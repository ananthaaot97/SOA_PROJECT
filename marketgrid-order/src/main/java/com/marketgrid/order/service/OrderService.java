package com.marketgrid.order.service;

import com.marketgrid.order.entity.Order;
import com.marketgrid.order.repository.OrderRepository;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;
import java.util.Map;
import java.util.HashMap;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final RestClient restClient;

    public OrderService(OrderRepository orderRepository, RestClient.Builder restClientBuilder) {
        this.orderRepository = orderRepository;
        this.restClient = restClientBuilder.baseUrl("http://marketgrid-product").build();
    }

    @CircuitBreaker(name = "productService", fallbackMethod = "productServiceFallback")
    @SuppressWarnings("unchecked")
    public Order createOrder(Order orderRequest) {
        if (orderRequest.getQuantity() == null || orderRequest.getQuantity() <= 0) {
            throw new RuntimeException("Quantity must be greater than 0");
        }

        // 1. Get Product
        Map<String, Object> product;
        try {
            product = restClient.get()
                    .uri("/products/{id}", orderRequest.getProductId())
                    .retrieve()
                    .body(Map.class);
        } catch (HttpClientErrorException.NotFound | HttpClientErrorException.BadRequest e) {
            throw new RuntimeException("Product with id " + orderRequest.getProductId() + " not found");
        }

        // 2. Check stock
        Integer availableStock = (Integer) product.get("quantity");
        if (availableStock == null || orderRequest.getQuantity() > availableStock) {
            throw new RuntimeException("Insufficient stock");
        }

        // 3. Reduce stock
        Map<String, Integer> stockRequest = new HashMap<>();
        stockRequest.put("quantity", orderRequest.getQuantity());

        try {
            restClient.put()
                    .uri("/products/{id}/stock", orderRequest.getProductId())
                    .header("X-Internal-Service", "order-service")
                    .body(stockRequest)
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException e) {
            throw new RuntimeException("Failed to reduce stock");
        }

        // 4. Save Order
        Order order = new Order();
        order.setUserId(orderRequest.getUserId());
        order.setProductId(orderRequest.getProductId());
        order.setProductName((String) product.get("name"));
        
        Double price = Double.valueOf(product.get("price").toString());
        order.setPrice(price);
        order.setQuantity(orderRequest.getQuantity());
        order.setTotalPrice(price * orderRequest.getQuantity());
        order.setStatus("PLACED");

        return orderRepository.save(order);
    }

    public Order productServiceFallback(Order orderRequest, Throwable t) {
        if (t instanceof RuntimeException && (t.getMessage().contains("must be greater than 0") 
                || t.getMessage().contains("not found") 
                || t.getMessage().contains("Insufficient stock") 
                || t.getMessage().contains("Failed to reduce stock"))) {
            throw (RuntimeException) t;
        }
        throw new RuntimeException("Product Service is currently unavailable");
    }

    public Order getOrderById(Long id) {
        return orderRepository.findById(id).orElseThrow(() -> new RuntimeException("Order not found"));
    }

    public List<Order> getOrdersByUserId(Long userId) {
        return orderRepository.findByUserId(userId);
    }

    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }
}
