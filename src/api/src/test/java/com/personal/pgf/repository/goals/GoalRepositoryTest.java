package com.personal.pgf.repository.goals;

import org.junit.jupiter.api.Test;

import java.sql.ResultSet;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GoalRepositoryTest {

    @Test
    void mapsMissingTargetHoursAsNull() throws Exception {
        ResultSet rs = mock(ResultSet.class);
        when(rs.getObject("target_hours", Integer.class)).thenReturn(null);
        when(rs.getObject("start_date", LocalDate.class)).thenReturn(LocalDate.of(2026, 12, 26));
        when(rs.getObject("deadline", LocalDate.class)).thenReturn(null);

        GoalRepository.GoalRow row = GoalRepository.map(rs);

        assertNull(row.targetHours());
    }

    @Test
    void mapsTargetHoursWhenPresent() throws Exception {
        ResultSet rs = mock(ResultSet.class);
        when(rs.getObject("target_hours", Integer.class)).thenReturn(365);
        when(rs.getObject("start_date", LocalDate.class)).thenReturn(LocalDate.of(2026, 1, 1));
        when(rs.getObject("deadline", LocalDate.class)).thenReturn(null);

        GoalRepository.GoalRow row = GoalRepository.map(rs);

        assertEquals(365, row.targetHours());
    }
}
