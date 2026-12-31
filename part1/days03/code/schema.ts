// typebox 的本质：用代码生成 JSON Schema。这里手写一个最小版，理解它到底在做什么。
// Pi 使用 typebox 定义工具参数；模型只看到最终导出的 JSON Schema，而不是 TS 类型。
// 目标：写出 { type, properties, required } 这样模型能理解的「工具说明书」。
type Schema = { type: string; description?: string; properties?: Record<string, Schema>; required?: string[]; enum?: string[] };

/** 字符串字段（可带 description 告诉模型这个参数是什么）。 */
export const str = (description?: string): Schema => ({ type: 'string', ...(description ? { description } : {}) });
/** 数字字段。 */
export const num = (description?: string): Schema => ({ type: 'number', ...(description ? { description } : {}) });
/** 枚举字段：模型只能从给定值里选。 */
export const oneOf = (values: string[]): Schema => ({ type: 'string', enum: values });
/** 对象：Obj 的所有属性默认都必填，并生成 required 数组。 */
export const obj = (properties: Record<string, Schema>): Schema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
});

/** 组装成工具定义：name + description + parameters（JSON Schema）。 */
export function defineTool(
  name: string,
  description: string,
  parameters: Schema,
): { name: string; description: string; parameters: Record<string, unknown> } {
  return { name, description, parameters: parameters as unknown as Record<string, unknown> };
}
