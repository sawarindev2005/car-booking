package com.example.carbooking.dto;

import java.math.BigDecimal;
import java.util.List;

public final class ReportDtos {
    private ReportDtos() {}

    public record MonthlyRevenue(int month, BigDecimal revenue, long bookings) {}

    public record RevenueReport(int year, BigDecimal total, List<MonthlyRevenue> months) {}

    public record PopularCar(Long carId, String carName, long bookings) {}
}
