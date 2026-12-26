package com.personal.pgf.repository.finance;

import com.personal.pgf.repository.Jdbc;
import com.personal.pgf.dto.finance.Category;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class CategoryRepository {

    private final Jdbc jdbc;

    public CategoryRepository(Jdbc jdbc) {
        this.jdbc = jdbc;
    }

    public List<Category> findAll() {
        return jdbc.query(
                "SELECT code, label, hint, is_fixed FROM category ORDER BY sort_order",
                rs -> new Category(rs.getString("code"), rs.getString("label"), rs.getString("hint"), rs.getBoolean("is_fixed")));
    }

    public boolean exists(String code) {
        return jdbc.queryOne("SELECT 1 FROM category WHERE code = ?", rs -> true, code).isPresent();
    }
}
