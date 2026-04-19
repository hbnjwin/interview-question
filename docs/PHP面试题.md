# PHP 面试题

## 一、基础语法

### 1.1 数据类型

Q：PHP 有哪些数据类型？

A：PHP 有 8 种基本数据类型：
- 标量类型：bool、int、float、string
- 复合类型：array、object
- 特殊类型：resource、NULL

PHP 8.0+ 新增联合类型（int|string）、8.1 新增枚举（enum）和交叉类型、8.2 新增 readonly 类。

### 1.2 == 和 === 的区别

Q：== 和 === 有什么区别？

A：
- `==`（松散比较）：比较值，会进行类型转换。`0 == "foo"` 在 PHP 7 中为 true（PHP 8 改为 false）
- `===`（严格比较）：比较值和类型，不做类型转换

```php
var_dump(0 == false);    // true（松散）
var_dump(0 === false);   // false（严格）
var_dump("" == null);    // true
var_dump("" === null);   // false
```

最佳实践：始终使用 `===`，避免隐式类型转换带来的 bug。

### 1.3 isset、empty、is_null 区别

Q：isset()、empty()、is_null() 的区别？

A：
| 表达式 | isset | empty | is_null |
|--------|-------|-------|---------|
| `$x = ""` | true | true | false |
| `$x = null` | false | true | true |
| `$x = 0` | true | true | false |
| `$x = false` | true | true | false |
| `$x = []` | true | true | false |
| 未定义 $x | false | true | 报 Notice |

- `isset()`：变量已声明且不为 null
- `empty()`：变量不存在或值为"空"（false/0/""/ null/[]/未定义）
- `is_null()`：值严格为 null

### 1.4 传值与传引用

Q：PHP 中传值和传引用的区别？

A：
- 传值：函数内修改不影响外部变量（默认行为）
- 传引用（&）：函数内修改直接影响外部变量

```php
function addOne($val) { $val++; }
function addOneRef(&$val) { $val++; }

$a = 1;
addOne($a);    // $a 仍为 1
addOneRef($a); // $a 变为 2
```

对象默认按"对象标识符"传递（类似引用），修改属性会影响原对象，但重新赋值不会。

### 1.5 单引号与双引号

Q：单引号和双引号字符串的区别？

A：
- 单引号：原样输出，不解析变量和转义序列（仅支持 `\\` 和 `\'`），编译更快
- 双引号：解析变量（`$var` 或 `{$var}`）和转义序列（`\n`、`\t` 等），需要词法分析

```php
$name = "World";
echo 'Hello $name\n';   // Hello $name\n（原样）
echo "Hello $name\n";   // Hello World（换行）
```

最佳实践：不需要变量解析时用单引号。

## 二、面向对象

### 2.1 访问控制

Q：public、protected、private、final 的区别？

A：
- `public`：任何地方都可访问
- `protected`：本类和子类可访问
- `private`：仅本类可访问
- `final`：修饰类不可被继承，修饰方法不可被重写

### 2.2 抽象类与接口

Q：抽象类和接口的区别？

A：
| 特性 | 抽象类（abstract） | 接口（interface） |
|------|-------------------|------------------|
| 实例化 | 不能 | 不能 |
| 方法实现 | 可以有具体方法 | PHP 8.0 前只能有抽象方法 |
| 属性 | 可以有属性 | 只能有常量 |
| 继承 | 单继承 | 可实现多个接口 |
| 构造函数 | 可以有 | 不能有 |

选择原则：is-a 关系用抽象类，can-do 能力用接口。

### 2.3 Trait

Q：Trait 是什么？解决什么问题？

A：Trait 是 PHP 5.4 引入的代码复用机制，解决单继承的局限性。一个类可以 use 多个 Trait。

```php
trait Cacheable {
    public function cache($key, $value, $ttl = 3600) {
        Redis::set($key, serialize($value), $ttl);
    }
}

trait Loggable {
    public function log($message) {
        file_put_contents('app.log', $message . "\n", FILE_APPEND);
    }
}

class UserService {
    use Cacheable, Loggable;
}
```

冲突解决：`insteadof` 指定使用哪个 Trait 的方法，`as` 给方法起别名。

### 2.4 魔术方法

Q：PHP 常用的魔术方法有哪些？

A：
- `__construct()`/`__destruct()`：构造/析构
- `__get()`/`__set()`：访问/设置不可访问属性时触发
- `__call()`/`__callStatic()`：调用不可访问方法时触发
- `__toString()`：对象转字符串
- `__invoke()`：对象当函数调用
- `__clone()`：clone 时触发
- `__serialize()`/`__unserialize()`：PHP 7.4+ 序列化控制

### 2.5 static、self、$this 的区别

Q：static、self、$this 有什么区别？

A：
- `$this`：当前实例对象，不能在静态方法中使用
- `self`：当前类本身，编译时绑定，不支持多态
- `static`：运行时绑定（后期静态绑定 LSB），支持多态

```php
class ParentClass {
    public static function create() {
        return new static(); // 后期静态绑定
    }
    public static function className() {
        return self::class;   // 始终返回 ParentClass
    }
}

class ChildClass extends ParentClass {}

$obj = ChildClass::create();        // ChildClass 实例
echo ChildClass::className();       // ParentClass（self 绑定到定义处）
```

## 三、PHP 内核与运行机制

### 3.1 PHP 代码执行过程

Q：PHP 代码是如何执行的？

A：
1. 词法分析（Lexing）：源码 → Token 序列
2. 语法分析（Parsing）：Token → 抽象语法树（AST）
3. 编译（Compilation）：AST → OPCode（操作码）
4. 执行（Execution）：Zend VM 逐条执行 OPCode

OPCache 扩展可以缓存编译后的 OPCode，跳过 1-3 步，显著提升性能。

### 3.2 PHP-FPM 工作模式

Q：PHP-FPM 的工作原理？

A：PHP-FPM（FastCGI Process Manager）是 PHP 的进程管理器：
- Master 进程：管理 Worker 进程池，监听端口
- Worker 进程：处理实际请求，每个进程独立

三种进程管理模式：
- `static`：固定数量 Worker，适合流量稳定
- `dynamic`：按需创建/销毁，min_spare ~ max_spare
- `ondemand`：无请求时无 Worker，适合低流量

关键配置：
```ini
pm.max_children = 50        ; 最大子进程数
pm.max_requests = 500       ; 每个进程处理多少请求后重启（防内存泄漏）
request_terminate_timeout = 30  ; 请求超时时间
```

### 3.3 PHP 8 新特性

Q：PHP 8.x 有哪些重要新特性？

A：
- PHP 8.0：JIT 编译器、命名参数、Match 表达式、Nullsafe 操作符（`?->`）、联合类型
- PHP 8.1：枚举（Enum）、Fibers（协程基础）、readonly 属性、交叉类型
- PHP 8.2：readonly 类、DNF 类型、独立 null/false/true 类型
- PHP 8.3：类常量类型声明、json_validate()、#[Override] 属性

```php
// 枚举 (8.1)
enum Status: string {
    case Active = 'active';
    case Inactive = 'inactive';
}

// Nullsafe (8.0)
$country = $user?->getAddress()?->getCountry();

// Match (8.0)
$result = match($status) {
    'active' => '激活',
    'inactive' => '未激活',
    default => '未知',
};
```

## 四、Laravel 框架

### 4.1 服务容器与依赖注入

Q：Laravel 服务容器的原理？

A：服务容器是 Laravel 的核心，负责管理类的依赖和执行依赖注入。

```php
// 绑定
$this->app->bind(PaymentInterface::class, StripePayment::class);
$this->app->singleton(CacheManager::class);

// 解析（自动注入）
class OrderController {
    public function __construct(
        private PaymentInterface $payment  // 自动从容器解析
    ) {}
}
```

原理：通过 PHP 反射（Reflection）分析构造函数参数的类型提示，递归解析依赖。

### 4.2 中间件

Q：Laravel 中间件的执行机制？

A：中间件采用洋葱模型（Pipeline），请求从外到内穿过中间件，响应从内到外返回。

```php
class CheckAge {
    public function handle(Request $request, Closure $next) {
        if ($request->age < 18) {
            return redirect('home');
        }
        $response = $next($request);  // 传递给下一层
        // 响应后处理（可选）
        return $response;
    }
}
```

### 4.3 Eloquent ORM

Q：Eloquent 的 N+1 问题和解决方案？

A：
```php
// N+1 问题
$books = Book::all();
foreach ($books as $book) {
    echo $book->author->name;  // 每次循环查一次 author
}

// 解决：预加载
$books = Book::with('author')->get();           // 贪婪加载
$books = Book::with(['author', 'tags'])->get();  // 多关系
$books->load('author');                          // 延迟预加载
```

### 4.4 队列与任务调度

Q：Laravel 队列的使用场景和驱动？

A：
- 场景：发送邮件/短信、图片处理、数据导入导出、第三方 API 调用
- 驱动：sync（同步）、database、Redis（推荐）、SQS、Beanstalkd

```php
// 分发任务
SendEmailJob::dispatch($user)->onQueue('emails');

// 任务类
class SendEmailJob implements ShouldQueue {
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public $tries = 3;           // 最大重试次数
    public $backoff = [10, 60];  // 重试间隔

    public function handle() {
        Mail::to($this->user)->send(new WelcomeMail());
    }

    public function failed(Throwable $e) {
        // 失败处理
    }
}
```

## 五、性能优化

### 5.1 PHP 性能优化手段

Q：PHP 应用有哪些常见的性能优化手段？

A：
- OPCache：缓存编译后的 OPCode，必开
- 数据库优化：索引、避免 N+1、读写分离
- 缓存：Redis 缓存热点数据、页面缓存、查询缓存
- PHP-FPM 调优：合理设置 max_children、max_requests
- 代码层面：减少文件 IO、避免在循环中查询、使用生成器处理大数据
- JIT（PHP 8.0+）：对 CPU 密集型有提升，Web 场景提升有限

### 5.2 Session 管理

Q：PHP Session 的工作原理？分布式环境怎么处理？

A：
1. 客户端首次请求，服务端生成 Session ID，通过 Cookie（PHPSESSID）返回
2. 后续请求携带 Cookie，服务端根据 ID 读取 Session 数据
3. 默认存储在文件系统（/tmp）

分布式方案：
- Redis 存储：`session.save_handler = redis`，所有节点共享
- 数据库存储：适合小规模
- JWT Token：无状态方案，不需要服务端存储

## 六、安全

### 6.1 常见安全问题

Q：PHP 开发中常见的安全问题和防范？

A：
- SQL 注入：使用 PDO 预处理语句（`prepare + bindParam`），ORM 框架自动处理
- XSS：输出时 `htmlspecialchars()` 转义，CSP 头
- CSRF：表单加 Token 验证（Laravel 自带 `@csrf`）
- 文件上传：验证 MIME 类型、限制大小、重命名、存储到非 Web 目录
- 密码存储：`password_hash()` + `password_verify()`，使用 bcrypt/argon2

```php
// SQL 注入防范
$stmt = $pdo->prepare("SELECT * FROM users WHERE email = ?");
$stmt->execute([$email]);

// 密码安全
$hash = password_hash($password, PASSWORD_BCRYPT);
$valid = password_verify($input, $hash);
```

## 七、常见面试题

### 7.1 数组函数

Q：PHP 常用数组函数？

A：
- 排序：`sort`/`rsort`/`asort`/`ksort`/`usort`
- 查找：`in_array`/`array_search`/`array_key_exists`
- 合并：`array_merge`/`array_combine`/`+`运算符
- 过滤：`array_filter`/`array_unique`
- 映射：`array_map`/`array_walk`/`array_reduce`
- 切片：`array_slice`/`array_splice`/`array_chunk`

注意：`array_merge` 数字键重新索引，`+` 运算符保留第一个数组的键。

### 7.2 PHP 与 Nginx 的交互

Q：Nginx + PHP-FPM 的请求处理流程？

A：
1. 客户端发送 HTTP 请求到 Nginx
2. Nginx 根据配置匹配 `.php` 请求
3. Nginx 通过 FastCGI 协议将请求转发给 PHP-FPM（Unix Socket 或 TCP）
4. PHP-FPM Master 分配一个空闲 Worker 进程处理
5. Worker 执行 PHP 脚本，返回结果给 Nginx
6. Nginx 将响应返回客户端

### 7.3 Composer 自动加载

Q：Composer 的自动加载机制？

A：Composer 支持 4 种自动加载方式：
- `psr-4`：命名空间映射到目录（推荐）
- `psr-0`：旧标准，下划线转目录
- `classmap`：扫描目录生成类名→文件映射
- `files`：每次请求都加载的文件（辅助函数）

```json
{
    "autoload": {
        "psr-4": {
            "App\\": "src/"
        }
    }
}
```

执行 `composer dump-autoload -o` 生成优化的类映射，生产环境必做。
