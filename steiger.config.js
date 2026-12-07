// Steiger 설정. Steiger는 폴더 구조가 FSD(Feature-Sliced Design) 규칙을 지키는지 검사합니다(pnpm lint:fsd).
// 예: 아래 층이 위 층을 가져오지 않는지, 슬라이스를 공개 API(index.js)로만 가져오는지, 한 폴더에 파일이 너무 많지 않은지.
// 권장 규칙 묶음(recommended)을 그대로 씁니다. ...는 배열을 펼쳐 새 배열에 담는 문법입니다.
import fsd from "@feature-sliced/steiger-plugin";
import { defineConfig } from "steiger";

export default defineConfig([...fsd.configs.recommended]);
