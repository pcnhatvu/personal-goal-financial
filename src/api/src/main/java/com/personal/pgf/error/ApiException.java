package com.personal.pgf.error;

import com.personal.pgf.dto.FieldError;

import java.util.List;

/** An error with a known HTTP status, rendered as application/problem+json. */
public class ApiException extends RuntimeException {

    private final int status;
    private final String title;
    private final transient List<FieldError> errors;

    private ApiException(int status, String title, String detail, List<FieldError> errors) {
        super(detail);
        this.status = status;
        this.title = title;
        this.errors = errors;
    }

    public static ApiException badRequest(String field, String message) {
        return new ApiException(400, "Bad Request", field + " " + message, List.of(new FieldError(field, message)));
    }

    public static ApiException notFound(String detail) {
        return new ApiException(404, "Not Found", detail, null);
    }

    public int status() {
        return status;
    }

    public String title() {
        return title;
    }

    public List<FieldError> errors() {
        return errors;
    }
}
