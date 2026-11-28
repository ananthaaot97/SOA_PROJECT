package com.marketgrid.admin.service;

import com.marketgrid.admin.entity.AuditLog;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AnalyticsAndReportsService {

    private final PlatformProxyService proxyService;
    private final AuditLogService auditLogService;

    public AnalyticsAndReportsService(PlatformProxyService proxyService, AuditLogService auditLogService) {
        this.proxyService = proxyService;
        this.auditLogService = auditLogService;
    }

    public Map<String, Object> getDashboardOverview(String authHeader) {
        List<Map<String, Object>> users = safeFetch(() -> proxyService.fetchAllUsers(authHeader));
        List<Map<String, Object>> vendors = safeFetch(() -> proxyService.fetchAllVendors(authHeader));
        List<Map<String, Object>> products = safeFetch(proxyService::fetchAllProducts);
        List<Map<String, Object>> orders = safeFetch(() -> proxyService.fetchAllOrders(authHeader));

        long activeUsers = users.stream().filter(u -> "ACTIVE".equalsIgnoreCase(str(u.get("status"), "ACTIVE"))).count();
        long suspendedUsers = users.stream().filter(u -> "SUSPENDED".equalsIgnoreCase(str(u.get("status"), ""))).count();
        long inactiveUsers = users.stream().filter(u -> "INACTIVE".equalsIgnoreCase(str(u.get("status"), ""))).count();

        long pendingVendors = vendors.stream().filter(v -> "PENDING".equalsIgnoreCase(str(v.get("status"), "APPROVED"))).count();
        long approvedVendors = vendors.stream().filter(v -> "APPROVED".equalsIgnoreCase(str(v.get("status"), "APPROVED"))).count();
        long rejectedVendors = vendors.stream().filter(v -> "REJECTED".equalsIgnoreCase(str(v.get("status"), ""))).count();
        long suspendedVendors = vendors.stream().filter(v -> "SUSPENDED".equalsIgnoreCase(str(v.get("status"), ""))).count();

        double totalRevenue = orders.stream().mapToDouble(o -> num(o.get("totalPrice"))).sum();
        long totalInventoryUnits = products.stream().mapToLong(p -> (long) num(p.get("quantity"))).sum();

        List<Map<String, Object>> pendingApplications = vendors.stream()
                .filter(v -> "PENDING".equalsIgnoreCase(str(v.get("status"), "")))
                .toList();

        List<AuditLog> recentActivity = auditLogService.findLogs(null, null, null, null, null)
                .stream()
                .limit(8)
                .toList();

        Map<String, Object> overview = new LinkedHashMap<>();
        overview.put("totalUsers", users.size());
        overview.put("activeUsers", activeUsers);
        overview.put("suspendedUsers", suspendedUsers);
        overview.put("inactiveUsers", inactiveUsers);
        overview.put("totalVendors", vendors.size());
        overview.put("pendingVendors", pendingVendors);
        overview.put("approvedVendors", approvedVendors);
        overview.put("rejectedVendors", rejectedVendors);
        overview.put("suspendedVendors", suspendedVendors);
        overview.put("totalProducts", products.size());
        overview.put("totalInventoryUnits", totalInventoryUnits);
        overview.put("totalOrders", orders.size());
        overview.put("totalOrderRevenue", totalRevenue);
        overview.put("pendingVendorApplications", pendingApplications);
        overview.put("recentActivity", recentActivity);
        return overview;
    }

    public Map<String, Object> getAnalytics(String authHeader, String range) {
        LocalDate cutoff = resolveCutoffDate(range);

        List<Map<String, Object>> users = safeFetch(() -> proxyService.fetchAllUsers(authHeader));
        List<Map<String, Object>> vendors = safeFetch(() -> proxyService.fetchAllVendors(authHeader));
        List<Map<String, Object>> products = safeFetch(proxyService::fetchAllProducts);
        List<Map<String, Object>> orders = safeFetch(() -> proxyService.fetchAllOrders(authHeader));

        Map<String, Long> userStatusDist = new LinkedHashMap<>();
        userStatusDist.put("ACTIVE", users.stream().filter(u -> "ACTIVE".equalsIgnoreCase(str(u.get("status"), "ACTIVE"))).count());
        userStatusDist.put("SUSPENDED", users.stream().filter(u -> "SUSPENDED".equalsIgnoreCase(str(u.get("status"), ""))).count());
        userStatusDist.put("INACTIVE", users.stream().filter(u -> "INACTIVE".equalsIgnoreCase(str(u.get("status"), ""))).count());

        Map<String, Long> vendorStatusDist = new LinkedHashMap<>();
        vendorStatusDist.put("PENDING", vendors.stream().filter(v -> "PENDING".equalsIgnoreCase(str(v.get("status"), ""))).count());
        vendorStatusDist.put("APPROVED", vendors.stream().filter(v -> "APPROVED".equalsIgnoreCase(str(v.get("status"), "APPROVED"))).count());
        vendorStatusDist.put("REJECTED", vendors.stream().filter(v -> "REJECTED".equalsIgnoreCase(str(v.get("status"), ""))).count());
        vendorStatusDist.put("SUSPENDED", vendors.stream().filter(v -> "SUSPENDED".equalsIgnoreCase(str(v.get("status"), ""))).count());

        // Real date-grouped trends (records missing createdAt are counted separately without fabrication)
        Map<String, Long> userTrendMap = new TreeMap<>();
        long usersWithoutDate = countByDate(users, cutoff, userTrendMap);

        Map<String, Long> vendorTrendMap = new TreeMap<>();
        long vendorsWithoutDate = countByDate(vendors, cutoff, vendorTrendMap);

        Map<String, Long> orderVolumeMap = new TreeMap<>();
        Map<String, Double> revenueTrendMap = new TreeMap<>();
        long ordersWithoutDate = 0;

        for (Map<String, Object> o : orders) {
            LocalDate date = parseDate(o.get("createdAt"));
            if (date == null) {
                ordersWithoutDate++;
                continue;
            }
            if (cutoff != null && date.isBefore(cutoff)) continue;
            String key = date.format(DateTimeFormatter.ISO_LOCAL_DATE);
            orderVolumeMap.merge(key, 1L, Long::sum);
            revenueTrendMap.merge(key, num(o.get("totalPrice")), Double::sum);
        }

        List<Map<String, Object>> orderTrends = new ArrayList<>();
        Set<String> orderDates = new TreeSet<>();
        orderDates.addAll(orderVolumeMap.keySet());
        orderDates.addAll(revenueTrendMap.keySet());
        for (String date : orderDates) {
            orderTrends.add(Map.of(
                    "date", date,
                    "orders", orderVolumeMap.getOrDefault(date, 0L),
                    "revenue", revenueTrendMap.getOrDefault(date, 0.0)
            ));
        }

        long inStockProducts = products.stream().filter(p -> num(p.get("quantity")) > 5).count();
        long lowStockProducts = products.stream().filter(p -> num(p.get("quantity")) > 0 && num(p.get("quantity")) <= 5).count();
        long outOfStockProducts = products.stream().filter(p -> num(p.get("quantity")) <= 0).count();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("range", range == null ? "30d" : range);
        result.put("userStatusDistribution", toChartList(userStatusDist));
        result.put("vendorApprovalDistribution", toChartList(vendorStatusDist));
        result.put("userRegistrationTrends", toDateCountList(userTrendMap));
        result.put("vendorRegistrationTrends", toDateCountList(vendorTrendMap));
        result.put("orderAndRevenueTrends", orderTrends);
        result.put("inventoryHealth", List.of(
                Map.of("name", "In Stock (>5)", "value", inStockProducts),
                Map.of("name", "Low Stock (1-5)", "value", lowStockProducts),
                Map.of("name", "Out of Stock", "value", outOfStockProducts)
        ));
        result.put("legacyCountsWithoutTimestamp", Map.of(
                "users", usersWithoutDate,
                "vendors", vendorsWithoutDate,
                "orders", ordersWithoutDate
        ));
        return result;
    }

    public Map<String, Object> buildUsersReport(String authHeader, String status, String search, LocalDate from, LocalDate to) {
        List<Map<String, Object>> users = proxyService.fetchAllUsers(authHeader);
        String sFilter = status != null ? status.trim().toUpperCase() : "";
        String q = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> filtered = users.stream()
                .filter(u -> sFilter.isEmpty() || sFilter.equalsIgnoreCase(str(u.get("status"), "ACTIVE")))
                .filter(u -> q.isEmpty()
                        || str(u.get("name"), "").toLowerCase().contains(q)
                        || str(u.get("email"), "").toLowerCase().contains(q))
                .filter(u -> matchesDateRange(u.get("createdAt"), from, to))
                .toList();

        return Map.of(
                "totalMatched", filtered.size(),
                "activeCount", filtered.stream().filter(u -> "ACTIVE".equalsIgnoreCase(str(u.get("status"), "ACTIVE"))).count(),
                "suspendedCount", filtered.stream().filter(u -> "SUSPENDED".equalsIgnoreCase(str(u.get("status"), ""))).count(),
                "records", filtered
        );
    }

    public Map<String, Object> buildVendorsReport(String authHeader, String status, String search, LocalDate from, LocalDate to) {
        List<Map<String, Object>> vendors = proxyService.fetchAllVendors(authHeader);
        List<Map<String, Object>> products = safeFetch(proxyService::fetchAllProducts);

        Map<Long, Long> productCounts = new HashMap<>();
        Map<Long, Long> stockCounts = new HashMap<>();
        for (Map<String, Object> p : products) {
            if (p.get("vendorId") != null) {
                long vid = Long.parseLong(p.get("vendorId").toString());
                productCounts.merge(vid, 1L, Long::sum);
                stockCounts.merge(vid, (long) num(p.get("quantity")), Long::sum);
            }
        }

        String sFilter = status != null ? status.trim().toUpperCase() : "";
        String q = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> filtered = vendors.stream()
                .filter(v -> sFilter.isEmpty() || sFilter.equalsIgnoreCase(str(v.get("status"), "APPROVED")))
                .filter(v -> q.isEmpty()
                        || str(v.get("name"), "").toLowerCase().contains(q)
                        || str(v.get("email"), "").toLowerCase().contains(q))
                .filter(v -> matchesDateRange(v.get("createdAt"), from, to))
                .map(v -> {
                    Map<String, Object> enriched = new LinkedHashMap<>(v);
                    long vid = Long.parseLong(v.get("id").toString());
                    enriched.put("productCount", productCounts.getOrDefault(vid, 0L));
                    enriched.put("totalStockUnits", stockCounts.getOrDefault(vid, 0L));
                    return enriched;
                })
                .toList();

        return Map.of(
                "totalMatched", filtered.size(),
                "approvedCount", filtered.stream().filter(v -> "APPROVED".equalsIgnoreCase(str(v.get("status"), "APPROVED"))).count(),
                "pendingCount", filtered.stream().filter(v -> "PENDING".equalsIgnoreCase(str(v.get("status"), ""))).count(),
                "rejectedCount", filtered.stream().filter(v -> "REJECTED".equalsIgnoreCase(str(v.get("status"), ""))).count(),
                "suspendedCount", filtered.stream().filter(v -> "SUSPENDED".equalsIgnoreCase(str(v.get("status"), ""))).count(),
                "records", filtered
        );
    }

    public Map<String, Object> buildOrdersReport(String authHeader, String search, LocalDate from, LocalDate to) {
        List<Map<String, Object>> orders = proxyService.fetchAllOrders(authHeader);
        String q = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> filtered = orders.stream()
                .filter(o -> q.isEmpty()
                        || str(o.get("productName"), "").toLowerCase().contains(q)
                        || str(o.get("id"), "").contains(q)
                        || str(o.get("status"), "").toLowerCase().contains(q))
                .filter(o -> matchesDateRange(o.get("createdAt"), from, to))
                .toList();

        double totalRevenue = filtered.stream().mapToDouble(o -> num(o.get("totalPrice"))).sum();
        long totalUnits = filtered.stream().mapToLong(o -> (long) num(o.get("quantity"))).sum();

        return Map.of(
                "totalMatched", filtered.size(),
                "totalUnits", totalUnits,
                "totalVerifiedRevenue", totalRevenue,
                "records", filtered
        );
    }

    private long countByDate(List<Map<String, Object>> items, LocalDate cutoff, Map<String, Long> dateMap) {
        long missing = 0;
        for (Map<String, Object> item : items) {
            LocalDate d = parseDate(item.get("createdAt"));
            if (d == null) {
                missing++;
                continue;
            }
            if (cutoff != null && d.isBefore(cutoff)) continue;
            String key = d.format(DateTimeFormatter.ISO_LOCAL_DATE);
            dateMap.merge(key, 1L, Long::sum);
        }
        return missing;
    }

    private static boolean matchesDateRange(Object createdAtObj, LocalDate from, LocalDate to) {
        if (from == null && to == null) return true;
        LocalDate date = parseDate(createdAtObj);
        if (date == null) return false;
        if (from != null && date.isBefore(from)) return false;
        return to == null || !date.isAfter(to);
    }

    private static LocalDate parseDate(Object raw) {
        if (raw == null) return null;
        try {
            return LocalDateTime.parse(raw.toString()).toLocalDate();
        } catch (Exception e) {
            try {
                return LocalDate.parse(raw.toString().substring(0, 10));
            } catch (Exception ignored) {
                return null;
            }
        }
    }

    private static LocalDate resolveCutoffDate(String range) {
        if (range == null || "30d".equalsIgnoreCase(range)) return LocalDate.now().minusDays(30);
        if ("7d".equalsIgnoreCase(range)) return LocalDate.now().minusDays(7);
        if ("90d".equalsIgnoreCase(range)) return LocalDate.now().minusDays(90);
        return null;
    }

    private static List<Map<String, Object>> toChartList(Map<String, Long> map) {
        List<Map<String, Object>> list = new ArrayList<>();
        map.forEach((k, v) -> list.add(Map.of("name", k, "value", v)));
        return list;
    }

    private static List<Map<String, Object>> toDateCountList(Map<String, Long> map) {
        List<Map<String, Object>> list = new ArrayList<>();
        map.forEach((k, v) -> list.add(Map.of("date", k, "count", v)));
        return list;
    }

    private static <T> List<T> safeFetch(java.util.function.Supplier<List<T>> supplier) {
        try {
            return supplier.get();
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private static String str(Object val, String fallback) {
        return val != null ? val.toString() : fallback;
    }

    private static double num(Object val) {
        if (val == null) return 0.0;
        try {
            return Double.parseDouble(val.toString());
        } catch (Exception e) {
            return 0.0;
        }
    }
}
