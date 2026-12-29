// 第 3 节：条件、循环、函数
// 运行：node 03-control.ts

// 普通函数：参数和返回值都可以写类型
function classify(role: string): string {
  if (role === 'user') {
    return '用户';
  } else if (role === 'assistant') {
    return '助手';
  }
  return '其他';
}

// 箭头函数 + 默认参数
const greet = (name: string, suffix = '同学') => `你好，${name}${suffix}`;

// for...of：挨个取出数组里的值
for (const role of ['user', 'assistant', 'tool']) {
  console.log(role, '->', classify(role));
}

console.log(greet('小龙'));
console.log(greet('小龙', '老师'));

// 改一改：给 classify 增加一个 'system' 分支，返回 '系统'。
