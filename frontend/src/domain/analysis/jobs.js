import { CAREERS } from "./careers.js";
export const JOBS = {
  ...CAREERS,
  data: {
    name: "데이터 분석가",
    english: "Data Analyst",
    target: [72, 90, 75, 62, 75],
    tracks: ["data", "ai"],
    description: "데이터에서 의미를 발견하고, 더 나은 의사결정을 만드는 사람",
  },
  frontend: {
    name: "프론트엔드 개발자",
    english: "Frontend Developer",
    target: [90, 50, 45, 88, 80],
    tracks: ["web", "design"],
    description: "사용자와 기술을 연결하는, 더 나은 디지털 경험의 설계자",
  },
  ai: {
    name: "AI 엔지니어",
    english: "AI Engineer",
    target: [90, 82, 95, 60, 75],
    tracks: ["ai", "data"],
    description: "모델과 알고리즘으로 일상의 가능성을 넓히는 사람",
  },
  product: {
    name: "서비스 기획자",
    english: "Product Planner",
    target: [45, 75, 40, 95, 95],
    tracks: ["design", "web"],
    description: "사용자의 문제를 발견하고, 서비스의 다음 방향을 만드는 사람",
  },
};
