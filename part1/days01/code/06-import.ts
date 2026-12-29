// 第 6 节（下）：模块导入
// 运行：node 06-import.ts
//
// 两个约定（后面每个文件夹都一样）：
// 1. code/package.json 里有 "type": "module"，才能用 import / export。
// 2. 导入本地文件必须写扩展名：'./06-export.ts'，不能写 './06-export'。

import { MODEL, add } from './06-export.ts';
import type { Point } from './06-export.ts';

const p: Point = { x: 1, y: 2 };
console.log('模型：', MODEL);
console.log('1 + 2 =', add(p.x, p.y));

// 改一改：把 './06-export.ts' 改成 './06-export'，再运行，读一读报错。
