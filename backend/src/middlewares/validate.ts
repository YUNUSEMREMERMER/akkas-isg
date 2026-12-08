import type { NextFunction, Request, Response } from "express";
import type { z } from "zod";
import { ValidationError } from "../lib/errors.js";

type Source = "body" | "query" | "params";

/** İstek parçasını zod şemasıyla doğrular; doğrulanmış veriyi req.valid[source] altına koyar. */
export function validate<S extends z.ZodType>(source: Source, schema: S) {
  return (req: Request, _res: Response, next: NextFunction) => {
    // Express 5'te gövdesiz isteklerde req.body undefined olur
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
      return next(new ValidationError(details));
    }
    req.valid = { ...req.valid, [source]: result.data };
    next();
  };
}

/** Route içinde doğrulanmış veriyi tipli almak için. */
export function validated<S extends z.ZodType>(req: Request, source: Source, _schema: S): z.infer<S> {
  return req.valid?.[source] as z.infer<S>;
}
