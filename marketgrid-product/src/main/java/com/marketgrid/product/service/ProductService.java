package com.marketgrid.product.service;

import com.marketgrid.product.entity.Product;
import com.marketgrid.product.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProductService {

    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Transactional
    public Product createProduct(Product product) {
        validateProductPayload(product);
        product.setName(product.getName().trim());
        if (product.getImageUrl() != null) {
            String trimmed = product.getImageUrl().trim();
            product.setImageUrl(trimmed.isEmpty() ? null : trimmed);
        }
        return productRepository.save(product);
    }

    public Product getProductById(Long id) {
        return productRepository.findById(id).orElseThrow(() -> new RuntimeException("Product not found"));
    }

    public List<Product> getAllProducts() {
        return productRepository.findAll();
    }

    @Transactional
    public Product updateProduct(Long id, Product updatedProduct) {
        validateProductPayload(updatedProduct);
        Product existing = getProductById(id);
        existing.setName(updatedProduct.getName().trim());
        existing.setPrice(updatedProduct.getPrice());
        existing.setQuantity(updatedProduct.getQuantity());
        if (updatedProduct.getImageUrl() != null) {
            String trimmed = updatedProduct.getImageUrl().trim();
            existing.setImageUrl(trimmed.isEmpty() ? null : trimmed);
        }
        return productRepository.save(existing);
    }

    @Transactional
    public void deleteProduct(Long id) {
        if (!productRepository.existsById(id)) {
            throw new RuntimeException("Product not found");
        }
        productRepository.deleteById(id);
    }

    @Transactional
    public Product reduceStock(Long id, int quantityToReduce) {
        if (quantityToReduce <= 0) {
            throw new IllegalArgumentException("Reduction quantity must be greater than 0");
        }
        Product product = getProductById(id);
        int currentStock = product.getQuantity() != null ? product.getQuantity() : 0;
        if (currentStock < quantityToReduce) {
            throw new RuntimeException("Not enough stock available");
        }
        product.setQuantity(currentStock - quantityToReduce);
        return productRepository.save(product);
    }

    private static void validateProductPayload(Product product) {
        if (product == null || product.getName() == null || product.getName().trim().length() < 2) {
            throw new IllegalArgumentException("Product name must be at least 2 characters.");
        }
        if (product.getPrice() == null || product.getPrice() <= 0) {
            throw new IllegalArgumentException("Product price must be greater than 0.");
        }
        if (product.getQuantity() == null || product.getQuantity() < 0) {
            throw new IllegalArgumentException("Product stock quantity must be 0 or greater.");
        }
    }

    public List<Product> getProductsByVendorId(Long vendorId) {
        return productRepository.findByVendorId(vendorId);
    }
}
