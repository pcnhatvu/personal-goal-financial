package com.personal.pgf.error;

import java.sql.SQLException;

/** Wraps a JDBC failure so callers don't deal with checked {@link SQLException}s. */
public class DataAccessException extends RuntimeException {

    public DataAccessException(SQLException cause) {
        super(cause.getMessage(), cause);
    }

    /** True when the database could not be reached (SQLState class 08, or no pooled connection in time). */
    public boolean isConnectionFailure() {
        for (Throwable t = getCause(); t != null; t = t.getCause()) {
            if (t instanceof SQLException sql && sql.getSQLState() != null && sql.getSQLState().startsWith("08")) {
                return true;
            }
            if (t.getMessage() != null && t.getMessage().contains("Acquisition timeout")) {
                return true;
            }
        }
        return false;
    }
}
