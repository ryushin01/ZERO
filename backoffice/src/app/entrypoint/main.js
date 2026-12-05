import "../styles/fonts.css";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/frame.css";
import "../styles/blocks.css";

import { startDayNight } from "#bo/features/day-night/index.js";
import { startApp } from "../render/app.js";

startApp();
startDayNight();
