package com.personal.pgf.dto.finance;

/** A spending category; {@code fixed} marks planned outflows (Mandatory, Invest). */
public record Category(String code, String label, String hint, boolean fixed) {
}
