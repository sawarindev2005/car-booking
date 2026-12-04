package com.example.carbooking.dto;

import java.util.List;

public record CarReviewsResponse(Double averageRating, long reviewCount, List<ReviewResponse> reviews) {
}
