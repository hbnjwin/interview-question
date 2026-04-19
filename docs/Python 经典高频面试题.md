# Python 经典高频面试题

# Python 经典高频面试题

## 一、基础语法与数据类型

### 1.Python 中可变对象和不可变对象有哪些？区别是什么？

**不可变对象：**int、float、str、tuple、frozenset、bytes

**可变对象：**list、dict、set、bytearray

区别：不可变对象修改时会创建新对象，可变对象可以原地修改。这直接影响函数参数传递和作为字典key的能力（只有不可变对象可以做key）。

Python

$$a=[1,2,3]$$

$$b=a$$

b.append(4)

$print(a)\#[1,2,3,4]-$  -可变对象，b和a指向同一对象

$$x="hello"$$

$$y=x$$

$y=y+"$ world"

print(x)# $"hello"$ -不可变对象，y指向了新对象

### 2．深拷贝和浅拷贝的区别？

**浅拷贝（copy)**：只复制最外层对象，内部嵌套对象仍然是引用。

**深拷贝（deepcopy)：**递归复制所有层级，完全独立。

Python

import copy

$$\mathrm {a}=[[1,2],[3,4]]$$

$b=\text {copy.copy(a)}$  ＃浅拷贝

$\mathrm {c}=\text {copy.deepcopy(a}$ )＃深拷贝

a[0].append(99)

$print(b[0])\#[1,2,99]$  -浅拷贝受影响

$print(c[0])\#[1,2]$ ]-深拷贝不受影响

### 3.is $和==的区别?$ 

· $=$ 比较值是否相等（调用eq)

· is比较是否是同一个对象（内存地址相同）

### Python

$$a=[1,2,3]$$

$$b=[1,2,3]$$

$\text {print}(\mathrm {a}==\mathrm {b})$ ＃True-值相等

print(a is b)#False-不是同一对象

＃注意小整数池：-5到256会被缓存

$$x=256$$

$$y=256$$

print(x is y) #True

### 4.Python的参数传递是值传递还是引用传递？

Python是＂传对象引用”（pass by object reference）。函数接收的是对象的引用副本：

· 对可变对象的修改会影响原对象

· 对不可变对象的＂修改”实际上是重新绑定，不影响原对象

### Python

def modify(lst,num):

lst.append(4)＃修改可变对象-影响外部

$\text {num}=\text {num}+1$  ＃重新绑定-不影响外部

my $\text {list}=[1,2,3]$ 

$$\text {my_{num}=}10$$

modify(mylist,mynum)

$$print(my\_list)\#[1,2,3,4]$$

$$print(my\_num)\#10$$

### 5.*args和 $**kwargs$  的作用？

＊args：接收任意数量的位置参数，打包为tuple

· ＊*kwargs：接收任意数量的关键字参数，打包为dict

<table border="1" ><tr>
<td>Python</td>
</tr></table>

def func $(*args,$ -**kwargs):

$$print(args)\#(1,2,3)$$

print(kwargs) # {'name': 'Alice', 'age': 30}

func(1,2,3,name='Alice', $\text {age}=30)$ 

## 二、函数与作用域

### 6．闭包是什么？举个例子。

闭包是一个函数对象，它记住了定义时所在作用域的变量，即使外部函数已经返回。

Python

def outer(x):

def inner(y):

return $x+y$  ＃inner记住了outer的x

return inner

$$\text {add5=outer}(5)$$

$$print(add5(3))\#8$$

### 7．装饰器的原理和用法？

装饰器本质是一个接收函数并返回新函数的高阶函数。

#### Python

import functools

def timer(func):

@functools.wraps(func)

def wrapper( $(*args,$ $**kwargs):$ 

import time

$$\text {start}=\text {time.time()}$$

$$\text {result}=\text {func}({}^{*}\text {args},{}^{**}\text {kwargs})$$

print(f"{func.name} 耗时： $\{time.time()-start:.4f\}s")$ ）

return result

return wrapper

@timer

def slowfunc():

import time

time.sleep(1)

slowfunc() # slowfunc 耗时：1.00xxs

### 8.lambda表达式的使用场景？

lambda用于创建简单的匿名函数，常配合map、filter、sorted 使用。

Python

＃排序

$$\text {students}=\left[\left({}^{\prime }\text {Alice',90}\right),\left({}^{\prime }\text {Bob',80}\right),\left({}^{\prime }\text {Charlie',95}\right)\right]$$

sorted(students, key=lambda x:x[1], $\text {reverse}=\text {True}$ )

＃过滤

list(filter(lambda $x:$ $x>0,[-1,2,-3,4]))\#[2,4]$ 

### 9.Python的作用域规则（LEGB)？

查找变量的顺序：Local→Enclosing→Global→Built-in

Python

$$x="global"$$

def outer():

$$x="enclosing"$$

def inner():

$$x="local"$$

print(x) # local

inner()

outer()

使用global和nonlocal可以修改外层变量。

## 三、面向对象

### 10.new和init的区别？

new：创建实例（类方法），返回实例对象

· init：初始化实例（实例方法），不返回值

<table border="1" ><tr>
<td>Python</td>
</tr></table>

class Singleton:

$$instance=None$$

def $\underline {}$ $new$ $\_(cls,$ $*args,$  $**kwargs):$ 

if cls. instance is None:

$$cls.\_instance=super().\_new\_(cls)$$

return cls.instance

def $\underline {}$ nit(self, value):

$$\text {self.value}=\text {value}$$

$$a=\text {Singleton}(1)$$

$$\mathrm {b}=\text {Singleton}(2)$$

print(a is b) ＃True-单例

print(a.value) #2

**11．类方法、静态方法、实例方法的区别？**

Python

class MyClass:

$$\text {class_{var}="class"}$$

def instancemethod(self):

＃实例方法：绑定实例

return self

@classmethod

def classmethod(cls):

＃类方法：绑定类

return cls.classvar

@staticmethod

def staticmethod():

＃静态方法：不绑定

return "independent"

### 12.MRO（方法解析顺序）是什么？

Python使用C3线性化算法确定多继承时方法的查找顺序。

Python

class A:

def say(self): print( $"A"$ )

class B(A):

def say(self): print( $"B"$ )

class CC(A):

def say(self): print("C")

class D(B,C):

pass

$$DO.say()$$

#B

$$\text {print}\left(\text {D._{mro}_{}}\right)\#\mathrm {D}->\mathrm {B}->\mathrm {C}->\mathrm {A}->\text {object}$$

### 13.slots的作用？

限制实例属性，节省内存（不再使用dict）。

Python

class Point:

$$\underline {slots}=('x','y')$$

$$def\_init\_(self,x,y):$$

$$\text {self.}\mathrm {x}=\mathrm {x}$$

$$\text {self.y=y}$$

$$\mathrm {p}=\text {Point}(1,2)$$

$\text {p.z=3}$ # AttributeError

### 14.property装饰器的用法？

将方法伪装成属性访问，实现getter/setter 逻辑。

Python

class Circle:

def $\underline {}$ init(self, radius):

self.radius=radius

@property

def radius(self):

return self.radius

@radius.setter

def radius(self, value):

if val $\text {lue}<0$ 

raise ValueError(＂半径不能为负＂）

s $\text {elf._{radius}=value}$ 

@property

def area(self):

import math

return math.pi *self.radius $**2$ 

## 四、迭代器与生成器

### 15．迭代器和可迭代对象的区别？

· **可迭代对象（Iterable)：**实现了iter方法，如list、str、dict

**迭代器（Iterator)：**实现了iter和next方法

Python

$$\text {my_{list}}=[1,2,3]$$

＃可迭代对象

$\text {my_{iter}=iter(my_{list})}$  ＃迭代器

print(next(myiter))

#1

### 16．生成器的原理和优势？

生成器是惰性求值的迭代器，用yield产出值，节省内存。

Python

＃生成器函数

def fibonacci(n):

$$a,\quad b=0,1$$

for-in range(n):

yield a

$$a,\quad b=b,a+b$$

＃生成器表达式

$\text {squares}=\left(\mathrm {x}^{**}2\right.$ for x in range(1000000))＃不占内存

＃对比列表推导

$\text {squares_{list}}=\left[\mathrm {x}^{**}2\right.$ for x in range(1000000)]＃占大量内存

### 17.yield和return的区别？

return 终止函数并返回值

yield暂停函数，保留状态，下次从暂停处继续

Python

def gen():

yield 1

yield 2

yield 3

$$g=gen()$$

$$print(next(g))\#1$$

$$print(next(g))\#2$$

$$print(next(g))\#3$$

**五、并发编程**

**18.GIL是什么？对多线程有什么影响？**

GIL（全局解释器锁）是CPython的互斥锁，同一时刻只允许一个线程执行Python字节码。

**CPU密集型任务：**多线程无法利用多核，应使用多进程（multiprocessing）

· **IO密集型任务：**多线程仍然有效，因为IO等待时会释放GIL

Python

＃CPU密集→多进程

from multiprocessing import Pool

＃IO密集→多线程或协程

import asyncio

import threadling

**19．多线程、多进程、协程的区别和适用场景？**

**多线程（threading)：**共享内存，受GIL限制，适合IO密集

**多进程（multiprocessing)**：独立内存，可利用多核，适合CPU密集

· **协程（asyncio)**：单线程内切换，开销最小，适合高并发IO

Python

＃协程示例

import asyncio

async def fetch(url):

await asyncio.sleep(1)＃模拟IO

returnf"Done: {url}"

async def main():

$tasks=[fetch(f"url_{{i}}")$ for i in range(10)]

$\text {results}=\text {aw}$ it asyncio.gather(*tasks)＃并发执行

asyncio.run(main())

### 20．线程安全怎么保证？

Python

import threading

$$\text {lock}=\text {threading.Lock}()$$

$$\text {counter}=0$$

def increment():

global counter

with lock:

＃使用上下文管理器自动获取／释放锁

$$\text {counter}+=1$$

## 六、内存管理与垃圾回收

### 21.Python的垃圾回收机制？

## 三种机制配合：

1. **引用计数（主要）：**每个对象维护引用计数，归零时立即回收

**2.** **标记-清除：**解决循环引用，遍历可达对象

3. **分代回收：**对象分为0/1/2三代，新对象在第0代，存活越久代数越高，扫描频率越低

Python

import gc

＃手动触发垃圾回收

gc.collect()

＃查看分代阈值

print(gc.getthreshold()) #(700,10,10)

### 22．内存泄漏的常见原因和排查方法？

常见原因：循环引用、全局变量持有大对象、未关闭的文件／连接、缓存无限增长

Python

＃排查工具

import tracemalloc

tracemalloc.start()

＃...执行代码...

snapshot=tracemalloc.takesnapshot()

topstats = snapshot.statistics('lineno')

for stat in topstats[:10]:

print(stat)

## 七、常用内置函数与模块

### 23.map、filter、reduce的用法？

### Python

from functools import reduce

＃ map：对每个元素应用函数

list(map(str,[1,2,3]))

$$\#['1','2','3']$$

＃filter：过滤元素

list(filter(lambda x: $x>0,[-1,2,-3,4]))\#[2,4]$ 

＃reduce：累积计算

reduce(lambda xx, $\left.\mathrm {y}:\mathrm {x}^{*}\mathrm {y},[1,2,3,4]\right)$  #24

**24.with 语句和上下文管理器？**

上下文管理器实现enter 和exit，确保资源正确释放。

Python

＃自定义上下文管理器

class FileManager:

definit(self, filename, mode):

$$\text {self.file}=\text {open(filename,mode)}$$

defenter(self):

return self.file

defexit(self,exctype,excval, $exc\_tb)$ ):

self.file.close()

return False ＃不吞异常

＃更简洁：用contextlib

from contextlib import contextmanager

@contextmanager

def openfile(name,mode):

$$f=\text {open(name,mode)}$$

try:

yield f

finally:

f.close()

### 25．列表推导式vs生成器表达式？

### Python

＃列表推导式-立即生成完整列表，占内存

$\text {squares}=\left[\mathrm {x}^{**}2\right.$ for x in range(10)]

＃生成器表达式-惰性求值，省内存

$\text {squares_{gen}=(x**2}$ for x in range(10))

＃字典推导式

$\mathrm {d}=\{\mathrm {k}:$ $V$ for k,v in zip('abc', [1,2,3])}

＃集合推导式

$s=\{x\%3$ for x in range(10)}

## 八、异常处理

### 26.try/except/else/finally的执行顺序？

Python

try:

$$\text {result}=10/2$$

except ZeroDivisionError:

print(＂除零错误＂） ＃有异常时执行

else:

print(＂没有异常＂)＃无异常时执行

finally:

print(＂总是执行＂)＃无论如何都执行

### 27．自定义异常的最佳实践？

#### Python

class AppError(Exception):

＂"＂应用基础异常＂"＂

pass

class ValidationError(AppError):

def $\{\}_{-}$ $init$ (self, field, message):

$$\text {self.field=field}$$

$$\text {self.message}=\text {message}$$

s $uper().\_init\_(field):{message}")$ 

＃使用

try:

raise ValidationError("email",＂格式不正确＂）

except ValidationError as e:

print(e.field,e.message)

## 九、数据结构与算法

### 28.dict的底层实现原理？

Python dict基于哈希表实现（ $(Python3.7+保证插入顺序)$  ：

1.

对key计算哈希值

2. 通过哈希值定位桶（bucket）

3. 哈希冲突时使用开放寻址法

时间复杂度：查找／插入／删除平均O(1),，最坏 $O(n)$ 

### 29.list和 deque的区别？

#### Python

from collections import deque

＃list：基于动态数组

＃-尾部操作O(1)，头部插入／删除O(n）

＃deque：基于双向链表

＃-两端操作都是O(1）

$$\mathrm {d}=\text {deque}([1,2,3])$$

$$d.appendleft(0)\#O(1)$$

d.popleft()

#O(1)

##### 30.defaultdict、OrderedDict、Counter的用法？

### Python

from collections import defaultdict, OrderedDict,Counter

＃ defaultdict：访问不存在的key时自动创建默认值

$$\mathrm {dd}=\text {defaultdict(list)}$$

dd['fruits'].append('apple')

＃Counter：计数器

$c=\text {Counter}(\text {'abracadabra'}$ )

print(c.mostcommon(3)) # $\left[\left({}^{\prime }\mathrm {a}^{\prime },5\right),\left({}^{\prime }\mathrm {b}^{\prime },2\right),\left({}^{\prime }\mathrm {r}^{\prime },2\right)\right]$ 

＃ OrderedDict:3.7前需要有序字典时使用

＃ $3.7+普通dict$ 已保证顺序，但OrderedDict支持movetoend等方法

## 十、高级特性

### 31．元类（metaclass）是什么？

元类是创建类的类。type是默认元类。

Python

class MyMeta(type):

defnew(mcs,namne, bases, namespace):

＃自动给所有方法加日志

for key, value in namespace.items():

if callable(value) and not key.startswith(''):

$$\text {namespace[key]=mcs.add_{logging}(value)}$$

return super(). new(mcs, name, bases, namespace)

@staticmethod

def addlogging(func):

def wrapper(*args, **kwargs):

print(f"Calling {func. $name_{}")$ 

return func $(*args,$ **kwargs)

return wrapper

class $MyClass(metaclass=MyMeta)$ :

def hello(self):

print("hello")

MyClass().hello()

# Calling hello

# hello

### 32．描述符（Descriptor）协议？

实现了 get、 $\checkmark$ set、delete 中任一方法的对象。

Python

class Validator:

definit(self, minval, maxval):

self.min $\text {val}=\text {min_{val}}$ 

self.maxv $\text {val=max_{val}}$ 

$def$ $set\_name$ (self,owner,rname):

$$\text {self.name}=\text {name}$$

def $get\_(self,obj,objtype=None):$ 

return getattr(obj,f{self.name}', None)

def $\_set\_$ (self,obj,value):

if not self.minval &lt;= value &lt;= self.maxval:

raise ValueError(f" {self.name} must be between $\{self.min\_val\}$  and {self.maxval}")

setattr(obj, $\mathrm {f}_{-}$ {self.name}', value)

class Student:

$$\text {age}=\text {Validator}(0,150)$$

$$\text {score}=\text {Validator}(0,100)$$

### 33.getattr 和 getattribute的区别？

getattribute：每次属性访问都会调用

getattr：只在属性不存在时调用（兜底）

Python

class MyObj:

definit(self):

$$\text {self.name="test"}$$

defgetattr(self,item):

return $f'\{item\}$  not found"

$$\text {obj}=\text {MyObj()}$$

print(obj.name)# $"test"$  -正常找到

print(obj.age) # $"age$  not found"-触发 getattr

### 34. dataclass的用法和优势？

Python

from dataclasses import dataclass,field

@dataclass

class User:

name:str

age:int

tags $:list=field(default\_factory=list)$ 

def isa $adult(sel)->bool:$ 

$$returnself.age>=18$$

＃自动生成 $\underline {}\mathrm {i}$ nit $repr\_,eq$ 

$$u=User("Alice",30)$$

$$print(u)\#User(name='Alice',age=30,tags=[])$$

### 35.walrus 运算符（:=）的使用场景？

$Python3.8+引入$ ，在表达式中赋值。

Python

＃读取文件

while $\text {(line:=f.readline()}$ ):

process(line)

＃列表推导中避免重复计算

result $\mathrm {ts}=[\mathrm {y}$ for xindataif $(\mathrm {y}:=\text {expensive}(\mathrm {x}))>\text {theshold}]$ 

＃正则匹配

import re

$$if(m:=re.match(r'(d+)',text)):$$

$$print(m.group(1))$$

## 十一、常见编码题

### 36．实现LRU缓存

Python

from collections import OrderedDict

class LRUCache:

definit(self, capacity: int):

$$\text {self.cache}=\text {OrderedDict()}$$

$$\text {self.capacity}=\text {capacity}$$

def get(self,key):

if key not in self.cache:

return-1

self.cache.movetoend(key)

return self.cache[key]

def put(self,key, value):

if key in self.cache:

self.cache.movetoend(key)

$$\text {self.cache[key]=value}$$

i $flen(self.cache)>self.capacity:$ 

$$self.cache.popitem(last=False)$$

### 37．用Python实现单例模式（多种方式）

#### Python

＃方式一：装饰器

def singleton(cls):

$$\text {instances}=\{\}$$

def getinstance( $(*args,$ $**kwargs):$ 

if cls not in instances:

$\text {instances}[\mathrm {cls}]=\mathrm {cls}\left({}^{*}\text {args},\right.$ $*$ $**kwargs)$ 

return instances[cls]

return getinstance

＃方式二： new

class Singleton:

$$instance=None$$

defnew(cls):

if cls. instance is None:

$\text {cls._{instance}}=\text {super}().\text {new}$ (cls)

return cls.instance

＃方式三：模块级别（最Pythonic)

# singletonmodule.py

classSingleton:

pass

$$\text {instance}=\text {Singleton()}$$

### 38．反转链表

#### Python

class ListNode:

def $-$ init(self, $\text {val}=0$ $:$ $\text {next=None)}$ 

$$\text {self.val=val}$$

$$\text {self.next}=\text {next}$$

$$defreverse\_list(head):$$

prev, $\text {curr}=\text {None,head}$ 

while curr:

curr.next, prev, $\text {curr}=\text {prev}$ ,curr,curr.next

return prev

## 十二、Python 3新特性速查

· **f-string** **(3.6):** f"Hello {name}"

· **dataclass** **(3.7):** @dataclass 自动生成样板代码

· **walrus 运算符（3.8)：** if $(\mathrm {n}:=\text {len}(\mathrm {a}))>10:$ 

· **字典合并（3.9)**:d1|d2

· **match-case(3.10)：**结构化模式匹配

· **异常组（3.11)**:ExceptionGroup

· **类型参数（3.12)**:def func[T](x:T)-&gt;T：

· **GIL可选（3.13实验性）**:free-threaded模式

