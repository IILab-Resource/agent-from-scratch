# 从零造一个终端编程 Agent · 课程内容目录

> 设计文档：`课程设计/从零构建终端编程Agent实训课程设计文档.md`
> **运行方式**：`cd <功能文件夹>/code && node demo.ts`（Node 22+，无需 npm install，无需构建）
> **API Key**：学生自备。复制根目录 `.env.example` 为 `.env` 后填写 
 

## 怎么用这套材料

1. 学生按顺序做，每个文件夹先读 `README.md`，再在 `code/` 里自己敲一遍；`code/` 里的参考实现**从第一天起完全公开**，可随时对照。
2. 每个文件夹都能独立运行：`node demo.ts`。 
 

## 一台机器上的最低环境

- Node.js ≥ 22.19（本机实测 22.22 可直接 `node demo.ts` 跑 TypeScript）
- 无 GPU、无 Docker、无 npm install
- 真实调用需要 DeepSeek Key：`DEEPSEEK_API_KEY` 与 `DEEPSEEK_MODEL` 写进 `.env`
