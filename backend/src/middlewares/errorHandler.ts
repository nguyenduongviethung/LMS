import { ErrorRequestHandler } from "express";
import { HttpError } from "../common/errors/HttpError";

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
    if (err instanceof HttpError) {
        return res.status(err.statusCode).json({
            error: err.message
        });
    }

    if (err instanceof Error) {
        console.error(err);
        return res.status(500).json({
            error: "Internal Server Error"
        });
    }

    // If the error is not an instance of HttpError or Error, we can handle it as an unknown error
    return res.status(500).json({
        error: "Unknown error"
    });
}
