package com.sakan.auth.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Blocks repeated failed logins per client IP + normalized username with 429 (problem+json) (M1-P1-01). */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class LoginRateLimitFilter extends OncePerRequestFilter {

    private static final int MAX_BODY_BYTES = 4096;
    private static final Pattern USERNAME_JSON = Pattern.compile("\"username\"\\s*:\\s*\"([^\"]{1,100})\"");

    private final LoginAttemptLimiter limiter;

    public LoginRateLimitFilter(LoginAttemptLimiter limiter) {
        this.limiter = limiter;
    }

    private static final Set<String> LOGIN_PATHS = Set.of("/api/auth/login", "/api/auth/admin/login");

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !("POST".equals(request.getMethod()) && LOGIN_PATHS.contains(request.getRequestURI()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        byte[] bodyBytes = request.getInputStream().readNBytes(MAX_BODY_BYTES);
        HttpServletRequest wrapped = new CachedBodyRequestWrapper(request, bodyBytes);

        // Resolved client IP (via server.forward-headers-strategy=native behind trusted proxy) + normalized username.
        String ip = request.getRemoteAddr();
        String username = extractNormalizedUsername(bodyBytes);
        String key = username.isEmpty() ? ip : ip + ":" + username;

        if (limiter.isBlocked(key)) {
            response.setStatus(429);
            response.setHeader("Retry-After", String.valueOf(limiter.retryAfterSeconds(key)));
            response.setContentType("application/problem+json");
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            String instance = request.getRequestURI() != null
                    ? request.getRequestURI().replace("\"", "\\\"")
                    : "";
            response.getWriter().write(
                    "{\"type\":\"https://api.sakan.com/errors/rate-limit-exceeded\",\"title\":\"Too Many Requests\","
                            + "\"status\":429,\"detail\":\"Too many failed login attempts. Try again later.\","
                            + "\"instance\":\"" + instance + "\"}");
            return;
        }

        chain.doFilter(wrapped, response);

        int status = response.getStatus();
        if (status == HttpServletResponse.SC_UNAUTHORIZED) {
            limiter.recordFailure(key);
        } else if (status == HttpServletResponse.SC_OK) {
            limiter.recordSuccess(key);
        }
    }

    private static String extractNormalizedUsername(byte[] bodyBytes) {
        if (bodyBytes.length == 0) {
            return "";
        }
        String text = new String(bodyBytes, StandardCharsets.UTF_8);
        Matcher matcher = USERNAME_JSON.matcher(text);
        return matcher.find() ? matcher.group(1).trim().toLowerCase(Locale.ROOT) : "";
    }

    private static final class CachedBodyRequestWrapper extends HttpServletRequestWrapper {
        private final byte[] body;

        CachedBodyRequestWrapper(HttpServletRequest request, byte[] body) {
            super(request);
            this.body = body;
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream bais = new ByteArrayInputStream(body);
            return new ServletInputStream() {
                @Override
                public boolean isFinished() {
                    return bais.available() == 0;
                }

                @Override
                public boolean isReady() {
                    return true;
                }

                @Override
                public void setReadListener(ReadListener readListener) {
                    // Synchronous stream
                }

                @Override
                public int read() {
                    return bais.read();
                }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }
    }
}
