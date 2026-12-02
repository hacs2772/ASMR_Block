package com.asmrblock.category;

import com.asmrblock.category.CategoryDtos.CategoryTreeResponse;
import com.asmrblock.category.CategoryDtos.ShopCountsResponse;
import com.asmrblock.category.CategoryDtos.TagResponse;
import com.asmrblock.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryService categoryService;

    // 메뉴 트리 (대분류 > 소분류)
    @GetMapping("/categories")
    public ApiResponse<List<CategoryTreeResponse>> getCategories() {
        return ApiResponse.ok(categoryService.getCategoryTree());
    }

    // 상점에 보이는 블록 수 (분류·태그별): 상점이 블록 없는 트리거·태그 버튼을 숨김
    @GetMapping("/blocks/shop-counts")
    public ApiResponse<ShopCountsResponse> getShopCounts() {
        return ApiResponse.ok(categoryService.getShopCounts());
    }

    // 소리 느낌 태그 (부드러운·바삭한·느린…, 올릴 때 고르고 상점에서 찾기)
    @GetMapping("/tags")
    public ApiResponse<List<TagResponse>> getTags() {
        return ApiResponse.ok(categoryService.getTags());
    }
}
