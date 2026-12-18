package com.sakan.common.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

/** 403 as RFC 7807 problem+json (authenticated but wrong role). */
@Component
public class RestAccessDeniedHandler implements AccessDeniedHandler {

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException accessDeniedException) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/problem+json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        String instance = request != null && request.getRequestURI() != null
                ? request.getRequestURI().replace("\"", "\\\"")
                : "";
        response.getWriter().write(
                "{\"type\":\"https://api.sakan.com/errors/forbidden\",\"title\":\"Forbidden\","
                        + "\"status\":403,\"detail\":\"Access denied\",\"instance\":\"" + instance + "\"}");
    }
}