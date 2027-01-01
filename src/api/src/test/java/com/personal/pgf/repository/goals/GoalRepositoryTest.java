package com.personal.pgf.repository.goals;

import org.junit.jupiter.api.Test;

import java.sql.ResultSet;
import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GoalRepositoryTest {

    @Test
    void mapsMissingTargetAsNull() throws Exception {
        ResultSet rs = mock(ResultSet.class);
        when(rs.getBigDecimal("target_amount")).thenReturn(null);
        when(rs.getString("target_unit")).thenReturn("hours");
        when(rs.getObject("start_date", LocalDate.class)).thenReturn(LocalDate.of(2026, 12, 26));
        when(rs.getObject("deadline", LocalDate.class)).thenReturn(null);

        GoalRepository.GoalRow row = GoalRepository.map(rs);

        assertNull(row.targetAmount());
        assertEquals("hours", row.unit());
    }

    @Test
    void mapsTargetAndItsUnitWhenPresent() throws Exception {
        ResultSet rs = mock(ResultSet.class);
        when(rs.getBigDecimal("target_amount")).thenReturn(new BigDecimal("365.00"));
        when(rs.getString("target_unit")).thenReturn("km");
        when(rs.getObject("start_date", LocalDate.class)).thenReturn(LocalDate.of(2026, 1, 1));
        when(rs.getObject("deadline", LocalDate.class)).thenReturn(null);

        GoalRepository.GoalRow row = GoalRepository.map(rs);

        assertEquals(new BigDecimal("365.00"), row.targetAmount());
        assertEquals("km", row.unit());
    }
}
