package com.example.demo;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class MarketgridEurekaApplicationTests {

    @Autowired private TestRestTemplate restTemplate;

    @Value("${eureka.client.register-with-eureka}")
    private boolean registerWithEureka;

    @Value("${eureka.client.fetch-registry}")
    private boolean fetchRegistry;

    @Test
    void contextLoadsInStandaloneRegistryMode() {
        assertThat(registerWithEureka).isFalse();
        assertThat(fetchRegistry).isFalse();
    }

    @Test
    void eurekaAppsEndpointRespondsOk() {
        ResponseEntity<String> response = restTemplate.getForEntity("/eureka/apps", String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }
}
