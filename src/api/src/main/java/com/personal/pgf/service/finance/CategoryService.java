package com.personal.pgf.service.finance;

import com.personal.pgf.dto.finance.Category;
import com.personal.pgf.repository.finance.CategoryRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class CategoryService {

    private final CategoryRepository categories;

    public CategoryService(CategoryRepository categories) {
        this.categories = categories;
    }

    public List<Category> list() {
        return categories.findAll();
    }
}
