package com.sakan;

import static org.assertj.core.api.Assertions.assertThat;

import com.sakan.demo.DemoShowcaseSeeder;
import com.sakan.support.tags.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Import;

@IntegrationTest
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class SakanApplicationTests {

	@Autowired
	private ApplicationContext context;

	@Test
	void contextLoads() {
		assertThat(context.getBeansOfType(DemoShowcaseSeeder.class)).isEmpty();
	}

}
