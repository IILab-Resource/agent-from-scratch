#  以 WorkBuddy 为统一平台的 AI 协作实践

 
> 教学主线：参考 Stanford CS193T *Thinking with AI*（批判性、负责任、有效地用 AI），结合生物医学公开数据库、文献证据与小样本合成数据场景  
> 工具平台：**WorkBuddy 统一主工具**（工作模式、项目指令、资料库/ima、专家/技能/专家团、连接器、安全中心、记忆、`/goal`、定时任务等）  
 
---

##  定位

### 教什么

- **不教手写编程代码**，而是教他们如何像严谨的科研人员一样**指挥、约束、核验 智能体(以workbuddy为例)** 完成学习与科研辅助任务。
- 把第一阶段学到的底层原理——Provider、上下文、Agent 循环、工具读写、沙箱审批、上下文压缩、评测——转化为**看得懂界面设置、查得出工具错误、做得了非 AI 核查**的实际判断力。
- 每个功能一个文件夹、一章完整讲义：包含概念精讲、真实已核实生物医学示例数据、可直接复制的 Prompt等。

### 不教什么（边界声明）

- **不要求学生手写 TypeScript / Python 代码**，也不开发自研 MCP server 或前端软件。WorkBuddy 在后台自动调用 Python 处理 CSV 属于平台内置工具能力，学生负责审查弹窗与核验结果。
- **不做临床诊疗训练**：全课程所有病例、组学、实验报告材料均为公开文献或明确标注的 100% 教学虚构合成数据；产出物一律声明“非临床/非诊疗用途，仅供学习与科研流程辅助”。
 

---
 
 
##  主要官方文档与参考来源

### WorkBuddy 官方文档（功能名称与机制核对依据）

- 官方文档总入口：`https://www.workbuddy.cn/docs/workbuddy/Overview`
 

### 教学思想与外部参考

- Stanford CS193T *Thinking with AI* 归档课程站：`https://web.stanford.edu/class/archive/cs/cs193t/cs193t.1272/`（课程大纲、`course-schedule.md`、Tutorial 机制、A1–A9 作业说明、Final Project rubric / early_advice）。
- SIB *Biodata Exploration* 培训仓库（`llm-biodata-training`，MIT 许可）与跨库无工具/有工具对照思想。
- LAB-Bench、BixBench（analysis capsule）、MedAgentBench、Biomni、Synthea / HL7 FHIR R4 等公开系统与基准作为背景对标（本讲义学生端均简化为零手写代码、小样本可人工核查的任务，不要求学生部署大型框架）。
