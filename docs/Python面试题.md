# Python 面试题

## 一、基础语法

### 1.1 可变与不可变类型

Q：Python 中哪些是可变类型，哪些是不可变类型？

A：
- 不可变类型：int、float、str、tuple、frozenset、bytes
- 可变类型：list、dict、set、bytearray

不可变类型的值一旦创建就不能修改，对其"修改"实际上是创建了新对象。可变类型可以原地修改，不会改变对象的 id。

```python
a = "hello"
print(id(a))
a += " world"  # 创建了新对象
print(id(a))   # id 变了

b = [1, 2]
print(id(b))
b.append(3)    # 原地修改
print(id(b))   # id 不变
```

### 1.2 深拷贝与浅拷贝

Q：深拷贝和浅拷贝的区别？

A：
- 浅拷贝（copy.copy）：创建新对象，但内部元素仍然是原对象的引用
- 深拷贝（copy.deepcopy）：递归创建所有层级的新对象，完全独立

```python
import copy
a = [[1, 2], [3, 4]]
b = copy.copy(a)       # 浅拷贝
c = copy.deepcopy(a)   # 深拷贝

a[0].append(99)
print(b[0])  # [1, 2, 99] — 浅拷贝受影响
print(c[0])  # [1, 2]     — 深拷贝不受影响
```

### 1.3 is 和 == 的区别

Q：is 和 == 有什么区别？

A：
- `==` 比较值是否相等（调用 `__eq__` 方法）
- `is` 比较是否是同一个对象（比较内存地址/id）

注意 Python 对小整数（-5 到 256）和短字符串有缓存池优化，所以 `a = 256; b = 256; a is b` 为 True，但 `a = 257; b = 257; a is b` 可能为 False。

### 1.4 *args 和 **kwargs

Q：*args 和 **kwargs 的作用？

A：
- `*args`：接收任意数量的位置参数，打包为 tuple
- `**kwargs`：接收任意数量的关键字参数，打包为 dict

```python
def func(*args, **kwargs):
    print(args)    # (1, 2, 3)
    print(kwargs)  # {'name': 'test', 'age': 20}

func(1, 2, 3, name='test', age=20)
```

### 1.5 列表推导式与生成器表达式

Q：列表推导式和生成器表达式的区别？

A：
- 列表推导式 `[x for x in range(10)]`：一次性生成完整列表，占用内存
- 生成器表达式 `(x for x in range(10))`：惰性求值，按需生成，省内存

处理大数据量时优先用生成器表达式。

## 二、函数与装饰器

### 2.1 闭包

Q：什么是闭包？使用场景？

A：闭包是指一个函数引用了其外部作用域的变量，即使外部函数已经返回，内部函数仍然可以访问这些变量。

```python
def counter():
    count = 0
    def increment():
        nonlocal count
        count += 1
        return count
    return increment

c = counter()
print(c())  # 1
print(c())  # 2
```

使用场景：装饰器、回调函数、延迟计算、数据封装。

### 2.2 装饰器

Q：装饰器的原理和使用？

A：装饰器本质是一个接收函数作为参数并返回新函数的高阶函数，用 `@` 语法糖简化调用。

```python
import functools
import time

def timer(func):
    @functools.wraps(func)  # 保留原函数元信息
    def wrapper(*args, **kwargs):
        start = time.time()
        result = func(*args, **kwargs)
        print(f"{func.__name__} 耗时: {time.time() - start:.4f}s")
        return result
    return wrapper

@timer
def slow_func():
    time.sleep(1)
```

带参数的装饰器需要三层嵌套：

```python
def retry(max_retries=3):
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            for i in range(max_retries):
                try:
                    return func(*args, **kwargs)
                except Exception as e:
                    if i == max_retries - 1:
                        raise
        return wrapper
    return decorator

@retry(max_retries=5)
def unstable_api():
    pass
```

### 2.3 lambda 表达式

Q：lambda 的使用场景和限制？

A：lambda 是匿名函数，只能包含单个表达式，适合简单的回调和排序 key。

```python
# 排序
students = [('Alice', 90), ('Bob', 85)]
students.sort(key=lambda x: x[1], reverse=True)

# map/filter
nums = [1, 2, 3, 4, 5]
evens = list(filter(lambda x: x % 2 == 0, nums))
```

限制：不能包含语句（if/for/while 等），复杂逻辑应使用 def 定义。

## 三、面向对象

### 3.1 类方法、静态方法、实例方法

Q：三种方法的区别？

A：
- 实例方法：第一个参数是 self（实例），可以访问实例属性和类属性
- 类方法（@classmethod）：第一个参数是 cls（类），可以访问类属性，常用于工厂方法
- 静态方法（@staticmethod）：无特殊参数，与类相关但不需要访问类或实例属性

```python
class MyClass:
    count = 0

    def instance_method(self):
        return f"实例方法, self={self}"

    @classmethod
    def class_method(cls):
        cls.count += 1
        return f"类方法, cls={cls}"

    @staticmethod
    def static_method():
        return "静态方法, 无特殊参数"
```

### 3.2 魔术方法

Q：常用的魔术方法有哪些？

A：
- `__init__`：构造方法，初始化实例
- `__new__`：创建实例（在 `__init__` 之前），用于单例模式
- `__str__`：print() 时调用，返回用户友好的字符串
- `__repr__`：调试时调用，返回开发者友好的字符串
- `__eq__`/`__lt__`/`__gt__`：比较运算符重载
- `__len__`：len() 调用
- `__getitem__`/`__setitem__`：支持下标访问
- `__enter__`/`__exit__`：上下文管理器（with 语句）
- `__call__`：使实例可调用

### 3.3 MRO 与多继承

Q：Python 的方法解析顺序（MRO）是什么？

A：Python 使用 C3 线性化算法确定多继承时的方法查找顺序。可以通过 `ClassName.__mro__` 或 `ClassName.mro()` 查看。

```python
class A: pass
class B(A): pass
class C(A): pass
class D(B, C): pass

print(D.__mro__)
# (D, B, C, A, object) — 深度优先，但保证每个类只出现一次
```

## 四、GIL 与并发

### 4.1 GIL 全局解释器锁

Q：什么是 GIL？它对多线程有什么影响？

A：GIL（Global Interpreter Lock）是 CPython 解释器中的互斥锁，同一时刻只允许一个线程执行 Python 字节码。

影响：
- CPU 密集型任务：多线程无法利用多核，应使用多进程（multiprocessing）
- IO 密集型任务：GIL 在 IO 等待时会释放，多线程仍然有效

```python
# CPU 密集型 → 多进程
from multiprocessing import Pool
with Pool(4) as p:
    results = p.map(cpu_heavy_func, data)

# IO 密集型 → 多线程或 asyncio
import asyncio
async def fetch_all(urls):
    async with aiohttp.ClientSession() as session:
        tasks = [session.get(url) for url in urls]
        return await asyncio.gather(*tasks)
```

### 4.2 多线程 vs 多进程 vs 协程

Q：三者的区别和适用场景？

A：
| 方式 | 开销 | 数据共享 | 适用场景 |
|------|------|---------|---------|
| 多线程 threading | 轻量 | 共享内存（需加锁） | IO 密集型 |
| 多进程 multiprocessing | 重量 | 独立内存（需 IPC） | CPU 密集型 |
| 协程 asyncio | 最轻 | 单线程内共享 | 高并发 IO |

### 4.3 线程安全

Q：如何保证线程安全？

A：
- `threading.Lock()`：互斥锁，同一时刻只有一个线程访问
- `threading.RLock()`：可重入锁，同一线程可多次获取
- `threading.Semaphore(n)`：信号量，限制并发数
- `queue.Queue`：线程安全的队列
- `threading.local()`：线程本地存储

## 五、内存管理与垃圾回收

### 5.1 内存管理机制

Q：Python 的内存管理机制？

A：
1. 引用计数（主要机制）：每个对象维护引用计数，计数为 0 时立即回收
2. 标记-清除：解决循环引用问题，遍历所有对象标记可达对象
3. 分代回收：将对象分为 0/1/2 三代，新对象在第 0 代，存活越久代数越高，高代回收频率低

```python
import sys
a = [1, 2, 3]
print(sys.getrefcount(a))  # 引用计数（比实际多1，因为 getrefcount 本身也引用了）

import gc
gc.collect()  # 手动触发垃圾回收
```

### 5.2 内存泄漏排查

Q：如何排查 Python 内存泄漏？

A：
- `tracemalloc`：标准库，追踪内存分配
- `objgraph`：可视化对象引用关系
- `gc.get_objects()`：获取所有被跟踪的对象
- 常见原因：循环引用、全局变量/缓存无限增长、未关闭的文件/连接

## 六、迭代器与生成器

### 6.1 迭代器协议

Q：迭代器和可迭代对象的区别？

A：
- 可迭代对象（Iterable）：实现了 `__iter__()` 方法，返回迭代器
- 迭代器（Iterator）：实现了 `__iter__()` 和 `__next__()` 方法

list、dict、str 是可迭代对象但不是迭代器。for 循环内部会先调用 `iter()` 获取迭代器，再反复调用 `next()` 直到 StopIteration。

### 6.2 生成器

Q：生成器的原理和 yield 的作用？

A：生成器是一种特殊的迭代器，使用 yield 关键字。函数执行到 yield 时暂停并返回值，下次调用 next() 时从暂停处继续执行。

```python
def fibonacci():
    a, b = 0, 1
    while True:
        yield a
        a, b = b, a + b

fib = fibonacci()
print([next(fib) for _ in range(10)])
# [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]
```

yield from：委托给子生成器

```python
def chain(*iterables):
    for it in iterables:
        yield from it

list(chain([1, 2], [3, 4]))  # [1, 2, 3, 4]
```

## 七、常用标准库

### 7.1 collections 模块

Q：collections 模块有哪些常用数据结构？

A：
- `defaultdict`：带默认值的字典，避免 KeyError
- `Counter`：计数器，统计元素出现次数
- `OrderedDict`：有序字典（Python 3.7+ dict 已有序，但 OrderedDict 支持 move_to_end）
- `deque`：双端队列，两端操作 O(1)
- `namedtuple`：具名元组，可通过属性名访问

```python
from collections import Counter, defaultdict, deque

# Counter
words = ['apple', 'banana', 'apple', 'cherry', 'banana', 'apple']
print(Counter(words).most_common(2))  # [('apple', 3), ('banana', 2)]

# defaultdict
graph = defaultdict(list)
graph['a'].append('b')  # 不会 KeyError

# deque
q = deque(maxlen=3)
q.append(1); q.append(2); q.append(3); q.append(4)
print(q)  # deque([2, 3, 4]) — 自动丢弃最旧的
```

### 7.2 functools 模块

Q：functools 常用功能？

A：
- `lru_cache`：函数结果缓存（备忘录模式）
- `partial`：偏函数，固定部分参数
- `wraps`：装饰器中保留原函数元信息
- `reduce`：累积计算

```python
from functools import lru_cache

@lru_cache(maxsize=128)
def fib(n):
    if n < 2: return n
    return fib(n-1) + fib(n-2)
```

## 八、Web 开发

### 8.1 WSGI 与 ASGI

Q：WSGI 和 ASGI 的区别？

A：
- WSGI（Web Server Gateway Interface）：同步协议，一个请求一个线程，适合传统 Web 应用。代表框架：Flask、Django
- ASGI（Asynchronous Server Gateway Interface）：异步协议，支持 WebSocket 和长连接。代表框架：FastAPI、Django 3.0+（Channels）

### 8.2 Django vs Flask vs FastAPI

Q：三大框架的选型？

A：
| 框架 | 特点 | 适用场景 |
|------|------|---------|
| Django | 全功能（ORM/Admin/Auth），约定大于配置 | 大型项目、快速原型、CMS |
| Flask | 微框架，灵活轻量，扩展丰富 | 中小型项目、API 服务 |
| FastAPI | 异步原生，自动文档，类型提示驱动 | 高性能 API、微服务 |

### 8.3 ORM N+1 问题

Q：什么是 N+1 查询问题？如何解决？

A：查询一个列表（1 次查询），然后对每条记录关联查询（N 次查询），总共 N+1 次。

Django 解决方案：
- `select_related`：JOIN 查询，适合 ForeignKey/OneToOne
- `prefetch_related`：额外查询 + Python 合并，适合 ManyToMany

```python
# N+1 问题
for book in Book.objects.all():
    print(book.author.name)  # 每次都查 author 表

# 解决
for book in Book.objects.select_related('author').all():
    print(book.author.name)  # 一次 JOIN 搞定
```

## 九、数据处理

### 9.1 Pandas 常见操作

Q：Pandas 数据处理的常用技巧？

A：
```python
import pandas as pd

# 读取
df = pd.read_csv('data.csv')

# 筛选
df[df['age'] > 30]
df.query('age > 30 and city == "北京"')

# 分组聚合
df.groupby('department')['salary'].agg(['mean', 'max', 'count'])

# 缺失值处理
df.fillna(0)
df.dropna(subset=['name'])

# 合并
pd.merge(df1, df2, on='id', how='left')

# 性能：大数据用 chunksize 分块
for chunk in pd.read_csv('big.csv', chunksize=10000):
    process(chunk)
```

### 9.2 正则表达式

Q：Python 正则表达式常用方法？

A：
```python
import re

# 匹配
re.match(r'^\d+', '123abc')     # 从头匹配
re.search(r'\d+', 'abc123def')  # 搜索第一个匹配
re.findall(r'\d+', 'a1b2c3')   # 所有匹配 → ['1', '2', '3']

# 替换
re.sub(r'\s+', ' ', 'a  b   c')  # 'a b c'

# 分组
m = re.search(r'(\d{4})-(\d{2})-(\d{2})', '2024-01-15')
m.group(1)  # '2024'

# 编译（多次使用时提升性能）
pattern = re.compile(r'\b\w+@\w+\.\w+\b')
emails = pattern.findall(text)
```

## 十、常见面试编程题

### 10.1 单例模式

Q：Python 实现单例模式的几种方式？

A：
```python
# 方式一：装饰器
def singleton(cls):
    instances = {}
    def get_instance(*args, **kwargs):
        if cls not in instances:
            instances[cls] = cls(*args, **kwargs)
        return instances[cls]
    return get_instance

# 方式二：__new__
class Singleton:
    _instance = None
    def __new__(cls, *args, **kwargs):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

# 方式三：元类
class SingletonMeta(type):
    _instances = {}
    def __call__(cls, *args, **kwargs):
        if cls not in cls._instances:
            cls._instances[cls] = super().__call__(*args, **kwargs)
        return cls._instances[cls]
```

### 10.2 LRU Cache 手写实现

Q：手写一个 LRU 缓存？

A：
```python
from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity: int):
        self.cache = OrderedDict()
        self.capacity = capacity

    def get(self, key):
        if key not in self.cache:
            return -1
        self.cache.move_to_end(key)
        return self.cache[key]

    def put(self, key, value):
        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = value
        if len(self.cache) > self.capacity:
            self.cache.popitem(last=False)
```

### 10.3 上下文管理器

Q：如何自定义上下文管理器？

A：两种方式：

```python
# 方式一：类实现
class Timer:
    def __enter__(self):
        self.start = time.time()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.elapsed = time.time() - self.start
        print(f"耗时: {self.elapsed:.4f}s")
        return False  # 不吞异常

# 方式二：contextmanager 装饰器
from contextlib import contextmanager

@contextmanager
def timer():
    start = time.time()
    yield
    print(f"耗时: {time.time() - start:.4f}s")

with timer():
    do_something()
```
