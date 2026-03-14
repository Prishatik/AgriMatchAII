import { Router, type IRouter } from "express";
import healthRouter from "./health";
import agrimatchRouter from "./agrimatch";
import openaiRouter from "./openai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(agrimatchRouter);
router.use(openaiRouter);

export default router;
