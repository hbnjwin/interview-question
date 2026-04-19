# Java面试相关

## Java面试相关

### 一、Spring Boot

#### 1.1自动配置原理

Spring Boot 通过＠EnableAutoConfiguration 注解触发自动配置，启动时扫描META-INF/spring.factories(Spring Boot 2.x）或 AutoConfiguration.imports(3.x）中注册的配置类，结合条件注解决定是否生效：

＠ConditionalOnClass:classpath 中存在某个类时生效

＠ConditionalOnMissingBean：容器中没有该Bean时才创建

＠ConditionalOnProperty：配置文件中某属性满足条件时生效

面试回答思路："Spring Boot的自动配置本质是约定大于配置，通过条件注解实现按需加载，开发者可以通过自定义配置覆盖默认行为。”

#### 1.2启动流程

1. SpringApplication.run(）创建应用上下文

2. 加载spring.factories中的初始化器和监听器

3. 创建并刷新 ApplicationContext

4. 执行自动配置，注册Bean

5. 启动内嵌 Tomcat/Undertow

### 6. 发布 ApplicationReadyEvent

#### 1.3 常见注解

@SpringBootApplication = @Configuration + @EnableAutoConfiguration + @ComponentScan

· @RestController = @Controller+@ResponseBody

＠RequestMapping /@GetMapping / @PostMapping：路由映射

＠Autowired/@Resource：依赖注入（@Autowired按类型，@Resource按名称）

＠Value/@ConfigurationProperties：配置绑定

#### 1.4 Spring Boot 3.x 新特性

· 最低JDK 17

· Jakarta EE 替代Java EE(javax.＊→jakarta.*）

· GraalVM原生镜像支持

· 新的声明式HTTP客户端（@HttpExchange）

#### 1.5常见面试题

Q:Spring Boot和Spring的区别？

A:Spring Boot是Spring的脚手架，提供自动配置、内嵌服务器、starter依赖管理，简化了Spring应用的搭建和部署，本质还是Spring。

Q：如何自定义一个Starter？

A：创建autoconfigure 模块→写配置类＋条件注解→注册到spring.factories→创建 starter 模块引入autoconfigure依赖。

Q：配置文件加载优先级？

A：命令行参数＞application-{profile}.yml&gt;application.yml＞默认值。外部配置＞内部配置。

### 二、Spring Cloud／微服务

#### 2.1核心组件（Spring Cloud Alibaba）

· Nacos：服务注册发现＋配置中心

· Sentinel：流控、熔断降级、系统保护

Gateway:API网关，路由转发＋过滤器链

· OpenFeign：声明式HTTP客户端，服务间调用

· Seata：分布式事务

#### 2.2 SpringCloud vs Dubbo

SpringCloud:HTTP/REST为主，生态全面（网关、配置、链路追踪一站式），适合中大型项目

· Dubbo**:**RPC协议，序列化效率高，性能更强，适合内部服务间高频调用

· 现实中常混用：Dubbo做内部RPC,SpringCloud 做网关和服务治理

#### 2.3 服务间通信

同步：OpenFeign（声明式，底层HTTP）、RestTemplate

· 异步：消息队列（RabbitMQ/Kafka）

#### 2.4常见面试题

Q：微服务拆分原则？

A：按业务域拆分（DDD限界上下文），单一职责，高内聚低耦合。避免过度拆分导致运维复杂度爆炸。

Q：服务雪崩怎么解决？

**A**：熔断（Sentinel)＋降级（返回兜底数据）＋限流（控制入口流量）＋超时控制＋重试策略（有上限）。

Q：分布式事务怎么处理？

A:

强一致：Seata AT模式（自动补偿）

· 最终一致：**本地消息表＋MQ、TCC、Saga**

· 实际项目中大多用最终一致性，强一致性能开销大

### 三、Nacos

#### 3.1两大核心功能

服务注册与发现：

· 服务启动时向 Nacos 注册实例（IP＋端口＋元数据）

· 消费者从Nacos拉取服务列表，配合负载均衡（Ribbon/LoadBalancer）调用

心跳机制：临时实例（默认）客户端主动上报心跳，超时剔除；持久实例由Nacos主动探测

配置中心：

· 集中管理配置，支持动态刷新（@RefreshScope)，无需重启服务

· 支持 Namespace+Group+Datald 三级隔离（环境隔离＋项目隔离＋配置文件隔离)

· 配置变更推送：长轮询机制，客户端每30s发起请求，有变更立即返回

#### 3.2 Nacos vs Eureka vs Zookeeper

· Nacos:AP/CP可切换，自带配置中心，功能最全

· Eureka:AP模式，只做注册发现，Netflix已停更

Zookeeper:CP模式，强一致但可用性稍差，选举期间不可用

#### 3.3常见面试题

Q:Nacos配置动态刷新原理？

A：客户端长轮询Nacos Server，对比配置MD5值，有变化则拉取最新配置，通过Spring 的RefreshScope 重新创建Bean。

Q:Nacos怎么做环境隔离？

A:Namespace 区分环境（dev/test/prod),Group区分项目或业务线，Datald 区分具体配置文件。

Q：临时实例和持久实例的区别？

A：临时实例靠客户端心跳维持，宕机自动剔除，适合微服务；持久实例由Nacos主动健康检查，不会自动剔除，适合数据库等基础设施。

### 四、Redis

#### 4.1数据结构与使用场景

· String：缓存、计数器、分布式锁（SETNX）、Session存储

Hash：对象缓存（用户信息、商品详情），比String存JSON更省内存且支持部分更新

· List：消息队列（简易版）、最新列表（朋友圈、时间线）

· Set**：**去重、共同好友（交集）、抽奖（随机弹出）

· ZSet（有序集合）：排行榜、延迟队列（score 存时间戳）

#### 4.2缓存三大问题

缓存穿透（查不存在的数据，绕过缓存直接打DB)：

· 布隆过滤器：提前把合法ID加入布隆过滤器，不存在的直接拦截

· 缓存空值：查询结果为空也缓存，设短TTL（如60s）

缓存击穿（热点key过期瞬间，大量请求涌入DB)：

· 互斥锁：SETNX加锁，只有一个线程查DB并回填缓存

· 逻辑过期：不设真实TTL,value里存过期时间，过期后异步刷新缓存雪崩（大量key同时过期，DB压力暴增）：

· TTL加随机值打散过期时间

· 多级缓存（本地缓存＋Redis）

熔断降级兜底

#### 4.3缓存与数据库一致性

Cache Aside 模式（最常用）：

· 读：先查缓存→命中返回；未命中→查DB→写缓存

· 写：先更新DB→再删缓存（不是更新缓存）

· 延迟双删：更新DB→删缓存→延迟500ms→再删一次（防止并发读写导致脏数据

)

#### 4.4 Redis 持久化

RDB：定时快照，恢复快但可能丢最后一次快照后的数据

· AOF：记录每条写命令，数据更安全但文件大、恢复慢

· 混合持久化（推荐）:RDB做全量＋AOF做增量，兼顾速度和安全

#### 4.5 Redis 集群方案

· 主从复制：读写分离，从节点只读

· 哨兵（Sentinel)：监控主节点，自动故障转移

· Cluster：分片集群，16384个slot分布在多个主节点，支持水平扩展

#### 4.6分布式锁

／／加锁

SET lockkey uniquevalue NX EX 30

／／释放锁（Lua脚本保证原子性）

if redis.call("get", KEYS[1])== ARGV[1] then

return redis.call("del", KEYS[1])

end

return 0

注意点：

· 必须设过期时间，防止死锁

· value 用唯一标识（UUID)，防止误删别人的锁

· 业务执行时间可能超过锁过期时间→Redisson看门狗自动续期

#### 4.7常见面试题

Q:Redis为什么快？

A：纯内存操作＋单线程避免上下文切换 $+IO$ 多路复用（epoll)＋高效数据结构（跳表、压缩列表等）。

Q:Redis 6.0为什么引入多线程？

A：多线程只用于网络IO（读写socket)，命令执行仍然是单线程，解决的是网络IO瓶颈而非计算瓶颈。

Q：大key怎么处理？

A:redis-cli--bigkeys 扫描→拆分（Hash分段、List分页）→异步删除（UNLINK 替代DEL )。

### 五、RabbitMQ/Kafka

#### 5.1 RabbitMQ

##### 核心概念：

· Producer→Exchange→Queue→Consumer

· 四种交换机：Direct（精确匹配 routingKey）、Topic（通配符＊和＃）、Fanout（广播）、Headers

消息可靠性三板斧：

· 生产端：confirm模式，消息到达交换机后回调确认；return模式，路由失败时回调

· Broker：队列持久化（durable=true)＋消息持久化（ $\text {deliveryMode=2}$ ）

· 消费端：手动ACK，业务处理完再确认；异常走nack＋重试或转死信队列死信队列（DLX)：

· 触发条件：消息被nack/reject且不重入队、TTL过期、队列满

· 用途：异常消息收集、延迟队列实现（消息设TTL→过期进死信→消费死信队列）延迟队列实现：

· 方案一：TTL＋死信交换机（有缺陷：队列头部阻塞）

· 方案二：延迟插件rabbitmqdelayedmessageexchange（推荐）

#### 5.2 Kafka

##### 核心概念：

· Topic→Partition → Offset

· 分区内有序，跨分区无序

· Consumer Group：同组内一个分区只能被一个消费者消费，实现负载均衡

为什么快：

· 顺序写磁盘（追加写，比随机写快几个数量级）

· 零拷贝（sendfile 系统调用）

· 分区并行＋批量发送＋压缩

适用场景：

· 日志采集、大数据管道、事件流、实时计算

· 高吞吐场景首选（百万级TPS）

#### 5.3 RabbitMQ vs Kafka

· RabbitMQ：万级TPS，支持复杂路由，消息确认机制完善，适合业务解耦和异步通知

· Kafka：百万级TPS，天然分布式，消息持久化到磁盘，适合日志和大数据场景

· 选型原则：业务消息用RabbitMQ，数据管道用 **Kafka**

###### 5.4常见面试题

Q：如何保证消息不丢失？

A：生产端confirm+Broker持久化＋消费端手动ACK，三个环节都要保障。

Q：如何保证消息不重复消费？

A：消费端做幂等-唯一消息ID+Redis去重，或业务唯一键＋数据库唯一约束。

Q：消息积压怎么处理？

A：临时扩容消费者→如果消费逻辑有问题先修复→积压严重可以转发到新队列再消费→事后复盘优化消费速度。

Q：如何保证消息顺序？

A:RabbitMQ：一个队列一个消费者。Kafka：同一业务key发到同一分区，分区内天然有序。

### 六、XXL-JOB分布式任务调度

#### 6.1架构

· 调度中心（xxl-job-admin)：负责任务管理、调度触发、执行日志

· 执行器（xxl-job-executor)：注册到调度中心，接收调度请求并执行任务逻辑

#### 6.2核心特性

可视化管理：Web界面配置任务、查看日志、手动触发

· 路由策略：轮询、随机、一致性Hash、最不经常使用、故障转移、分片广播等

· 分片广播：一个任务拆成多片，分发到多个执行器并行处理（适合大数据量批处理）

· 失败重试＋告警：任务失败自动重试，支持邮件告警

· GLUE模式：在线编写任务代码，无需重新部署

#### 6.3使用方式

Java

@XxlJob("myJobHandler")

public void myJobHandler() {

／／获取分片参数

int shardIndex =XxlJobHelper.getShardIndex();

int shardTotal=XxlJobHelper.getShardTotal();

／／业务逻辑：按分片处理数据

List&lt;Order&gt; orders = orderMapper.selectByyShard(shardIndex,shardTotal);

for (Order order : orders) {

／／处理逻辑

～了

XxlJobHelper.handleSuccess(＂处理完成＂)；

了

#### 6.4常见面试题

Q:XXL-JOB和 Spring@Scheduled的区别？

A:@Scheduled是单机调度，集群部署会重复执行；XXL-JOB是分布式调度，保证同一时刻只有一个实例执行（或分片并行），支持可视化管理、失败重试、日志追踪。

Q：分片广播怎么用？

A：调度中心把任务广播到所有执行器，每个执行器拿到自己的分片序号和总分片数，按取模等方式处理各自的数据段，实现并行加速。

Q：任务执行超时怎么办？

A：配置任务超时时间，超时自动kill；配合失败重试策略；关键任务加告警通知。

# 七、高并发

## 7.1分层解决方案

接入层（挡住流量）：

· Nginx负载均衡：轮询、权重、iphash、leastconn

限流：Nginx层limitreq（漏桶），网关层Sentinel（令牌桶）

· CDN加速静态资源，动静分离

服务层（扛住压力）：

· 无状态设计，Session存Redis，服务随时水平扩容

· 线程池调优：核心线程数、队列策略、拒绝策略

· 异步化：非核心逻辑丢MQ异步处理，主流程快速返回

· 熔断降级：Sentinel保护核心链路

缓存层（减少穿透）：

· 多级缓存：本地缓存（Caffeine）→Redis→数据库

热点数据预加载，大促前预热

数据库层（最后防线）：

· 读写分离：主库写，从库读

· 分库分表：ShardingSphere 水平分片

· 索引优化＋连接池调优（HikariCP）

## 7.2秒杀系统设计

1. 前端： $按钮防抖+倒计时$ ，防重复提交

2. 接入层：Nginx限流，同一用户短时间只放一个请求

3. 服务层：Redis预减库存（DECR)，库存≤0直接返回

4. 下单：库存扣减成功→发MQ→异步创建订单

5. 数据库：乐观锁扣减UPDATE stock SET count = count - 1 WHERE $\mathrm {id}?$ $\text {ANDcount}>0$ 

6.

兜底：订单超时未支付→延迟队列回滚库存

## 7.3常见面试题

Q:QPS从100涨到10000怎么办？

A：加缓 $分库分表+MQ削峰$ $\begin{aligned}&\text {存}(80\%\text {读请求不到}DB)\rightarrow 水平扩容+负载均衡\rightarrow 读写分离\rightarrow 热点限流降级\rightarrow \\ &+MQ\text {削峰}。\end{aligned}$ 

Q：线程池参数怎么设置？

**A:**CPU密集型： $\text {亥心线程数}=CPU核数+1;10密集型:核心线程数=CPU核数\times 2(或$ 核数x2（或根据IO等待比例计算）。实际要压测调优。

Q：令牌桶和漏桶的区别？

A：漏桶匀速出水，平滑流量但无法应对突发；令牌桶允许一定程度的突发（桶里有令牌就能通过），更灵活。

# 八、Sentinel 熔断降级

## 8.1三大核心能力

流量控制：基于QPS或并发线程数限流，支持直接拒绝、Warm Up（预热）、排队等待

· 熔断降级：当下游服务异常时快速失败，防止级联雪崩

· 系统保护：根据系统负载（CPU、RT、入口QPS）自适应限流

## 8.2熔断策略

· 慢调用比例：RT超过阈值的请求占比超过设定值→触发熔断

· 异常比例：错误率超标→熔断

· 异常数：单位时间内异常次数超标→熔断

## 8.3熔断状态机

Closed（正常）→Open（熔断，直接走fallback）→Half-Open（探测期，放少量请求试探）→成功则回到Closed，失败则回到Open

## 8.4使用方式

Java

@SentinelResource(valu $\text {ue}=\text {"getOrder"}$ 

$$fallback="getOrderFallback",$$

$blockHandler="getOrderBlockHandler")$ er = "getOrderBlockHandler")

public Order getOrder(Long id) {

return orderService.getById(id);

了

／／业务异常降级

public Order getOrderFallback(Long id, Throwable t){

return new Order(＂兜底数据＂)；

～了

／／限流／熔断降级

public Order getOrderBlockHandler(Long id, BlockException e){

return new Order(＂系统繁忙，请稍后重试＂)；

了

## 8.5 Sentinel vs Hystrix

· Sentinel：轻量级，实时监控控制台，规则可动态推送（配合Nacos)，持续维护

· Hystrix:Netflix已停更，基于线程池隔离（资源消耗大）,Sentinel基于信号量隔离更轻量

# 九、MySQL优化

## 9.1索引优化

· 联合索引遵循最左匹配原则

· 覆盖索引：查询字段都在索引中，避免回表

索引失效场景：LIKE'%xxx＇、对索引列做函数运算、隐式类型转换、OR连接非索引列

EXPLAIN关键字段：type（至少ref级别）、Extra（避免Using filesort/Using temporary)

## 9.2大表优化

· 垂直拆分：大字段（text/blob）拆到扩展表

· 水平分表：按业务字段（userid）取模分表，ShardingSphere 透明路由

· 归档历史数据：冷热分离，历史数据迁移到归档表

· 分页优化：深分页用游标（ $WHEREid>lastIdLIMIT20$ ）替代OFFSET

## 9.3锁机制

· 行锁vs表锁：InnoDB默认行锁（基于索引），未命中索引退化为表锁

· 乐观锁：版本号／CAS(UPDATE... SET version = version+1 $\text {WHEREversio?)}$ 

· 悲观锁：SELECT...FOR UPDATE

· 死锁排查：SHOW ENGINE INNODB STATUS，保持加锁顺序一致

## 9.4事务与MVCC

四大隔离级别：读未提交、读已提交、可重复读（MySQL默认）、串行化

MVCC原理：通过undo log $\text {版本链}+\text {ReadView}$ 实现快照读，不加锁也能读到一致性数据

· 可重复读下的幻读：通过Next-Key Lock（行锁＋间隙锁）解决

# 十、防重放与接口安全

## 10.1防重放攻击

请求参数：timestamp+nonce（随机串） $+sign$ （签名）

校验流程：

1. 检查timestamp是否在5分钟内，超时直接拒绝

2. 检查nonce是否在Redis中存在（TTL5分钟），存在则拒绝（重放）

3. 用密钥对请求参数做HMAC-SHA256签名验证，防篡改

4. 校验通过，nonce写入Redis

## 10.2接口幂等

· 唯一请求 $ID+Redis去重$ 

· 数据库唯一约束（订单号唯一索引）

· 状态机控制（订单状态只能单向流转：待支付→已支付→已发货）

Token机制：进入页面先获取token，提交时带上，后端校验并删除，第二次提交token 不存在则拒绝

## 10.3数据安全

· 传输层：HTTPS/TLS加密

· 存储层：敏感字段AES加密，密码用BCrypt单向哈希

· 接口层：参数签名防篡改、SQL注入防护（MyBatis#{｝预编译）、XSS过滤

# 十一、Java基础高频面试题

## 11.1集合框架

· ArrayList vs LinkedList: ArrayList 随机访问O(1)，增删O(n);LinkedList 增删 O(1）（已知节点），随机访问O(n）。实际开发ArrayList用得多（CPU缓存友好）

· HashMap 原理： $数组+链表+红黑树$  （JDK8+，，链表长度 $>8$ 且数组长度≥64转红黑树）

HashMap 线程不安全：并发put可能数据覆盖。线程安全用ConcurrentHashMap（分段锁／CAS+synchronized）

· HashMap扩容：默认负载因子0.75，容量翻倍，重新hash分布

## 11.2并发编程

synchronized vs ReentrantLock:synchronized是JVM层面（自动释放），ReentrantLock是API层面（手动释放，支持公平锁、可中断、条件变量）

· volatile：保证可见性和禁止指令重排，不保证原子性

· 线程池核心参数：**corePoolSize、maximumPoolSize、keepAliveTime、workQueue** **、rejectedHandler**

· 线程池执行流程：核心线程→队列→最大线程→拒绝策略

· AQS (AbstractQueuedSynchronizer): **ReentrantLock、CountDownLatch、**Semaphore的底层实现，基于state+CLH队列

## 11.3 JVM

内存区域：堆（对象实例）、栈（方法调用）、方法区／元空间（类信息）、程序计数器

GC算法：标记-清除、标记-整理、复制算法

垃圾收集器：G1(JDK9＋默认）、ZGC（低延迟）、CMS（已废弃）

OOM排查：-XX:+HeapDumpOnOutOfMemoryError 导出堆转储→MAT/VisualVM分析大对象和泄漏引用链

**·** 类加载机制：加载→验证→准备→解析→初始化，双亲委派模型（先委托父加载器）

**11.4 Spring 核心**

· IOC：控制反转，对象的创建和依赖关系由容器管理，而非手动new

· AOP：面向切面编程，通过动态代理（JDK代理／CGLIB）实现日志、事务、权限等横切关注点

Bean生命周期：实例化→属性注入→Aware接口回调→BeanPostProcessor 前置→初始化方法→BeanPostProcessor后置→使用→销毁

· **Bean** 作用域：singleton（默认）、prototype、request、session

· 循环依赖：三级缓存解决（singletonObjects →earlySingletonObjects →singletonFactories)，仅对单例setter注入有效，构造器注入无法解决**11.5设计模式（常问）**

· 单例模式：双重检查锁（DCL）、枚举实现

· 工厂模式：Spring的BeanFactory就是工厂模式

· 代理模式：Spring AOP的核心（JDK动态代理／CGLIB）

· 策略模式：替代大量if-else，如支付方式选择

· 观察者模式：Spring的事件机制（ApplicationEvent+ApplicationListener）

· 模板方法：JdbcTemplate、RestTemplate

# 十二、Python开发

## 12.1包管理工具对比

pip:Python默认包管理器，pip install、requirements.txt管理依赖，简单直接但不处理依赖冲突

**·** **poetry**：现代化依赖管理＋打包工具，pyproject.toml+poetry.lock 锁定精确版本，自动解析依赖冲突，虚拟环境管理一体化

· uv:Rust编写的超快包管理器（Astral出品），兼容pip命令，速度比pip快10-100倍，支持uv pip install、uv venv，逐渐成为新项目首选

面试怎么说：“日常开发用poetry管理项目依赖，pyproject.toml 统一配置，lock文件保证团队环境一致；新项目开始尝试uv，安装速度显著提升；pip用于快速脚本和简单场景。”

## 12.2 Pandas 数据处理

核心概念：

· DataFrame（二维表）和Series（一维列）

· 常用操作：读取数据（readcsv/readsql）、筛选（loc/iloc）、分组聚合（groupby）、合并（merge/concat）、透视表（pivottable）

性能优化：

· 指定dtype减少内存占用

· 用itertuples(）替代iterrows(）

· 大数据量用chunksize分块读取

· 向量化操作替代循环

实际场景举例：“在新能源项目中，用Pandas处理气象站采集的原始数据-清洗异常值、时间对齐、特征工程（滑动窗口均值、辐照度累计值），为功率预测模型准备训练数据。”**12.3 Transformers (Hugging Face)**

· 预训练模型加载：AutoModel.frompretrained() / AutoTokenizer.frompretrained(）

· Pipeline 快速推理：pipeline("text-classification")/pipeline("ner"）等

· 微调流程：加载预训练模型→准备数据集（Dataset）→配置TrainingArguments→Trainer 训练

· 常见任务：文本分类、命名实体识别（NER）、文本生成、问答、Embedding提取实际场景举例：“在烟草AI卷宗评审项目中，使用Transformers 加载预训练语言模型做文档理解和关键信息抽取，结合知识图谱实现智能审核。”

# 十三、Docker/Docker Compose

## 13.1 Docker 基础

核心概念：

· 镜像（Image)：只读模板，分层构建

· 容器（Container)：镜像的运行实例

· **Dockerfile**：构建镜像的脚本

Dockerfile 最佳实践：

· 多阶段构建减小镜像体积

· 合理利用缓存（变化少的层放前面）

使用.dockerignore 排除无关文件

· 非root用户运行（安全）

Dockerfile

＃多阶段构建示例

FROM maven:3.9-eclipse-temurin-17 AS build

WORKDIR/app

COPY pom.xml.

RUN mvn dependency:go-offline

COPY src./src

RUN mvn package -DskipTests

FROM eclipse-temurin:17-jre-alpine

COPY--from=build/app/target/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]

## 13.2 Docker Compose

· 用YAML定义多容器应用，一键编排

· services：服务定义（镜像、端口、环境变量）

· volumes：数据持久化

networks：容器间网络通信

· dependson：启动依赖顺序（不等待就绪，需配合healthcheck）

YAML

services:

app:

build: .

ports:

- "8080:8080"

dependson:

mysql:

condition:servicehealthy

environment:

- SPRINGPROFILESACTIVE=prod

mysql:

image: mysql:8.0

volumes:

-mysql-data:/var/lib/mysql

environment:

- MYSQLROOTPASSWORD=xxx

healthcheck:

test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]

interval: 10s

timeout: 5s

retries: 3

redis:

image: redis:7-alpine

volumes:

mysql-data:

常用命令：

docker-compose up-d：后台启动

docker-compose logs-f app：查看日志

· docker-compose down-v：停止并删除卷

docker-compose exec app sh：进入容器

## 13.3常见面试题

Q：镜像和容器的区别？

A：镜像是只读模板（类比类），容器是镜像的运行实例（类比对象）。一个镜像可以创建多个容器。

Q:Docker 网络模式？

A:bridge（默认，容器间通过虚拟网桥通信）、host（共享宿主机网络）、none（无网络）、自定义网络（推荐，支持容器名DNS解析）。

Q：数据怎么持久化？

A:Volume(Docker管理，推荐）、Bind Mount（挂载宿主机目录）、tmpfs（内存临时存储)。

# 十四、自动化测试

## 14.1测试分层

· 单元测试：JUnit 5+Mockito，测试单个方法／类，Mock 外部依赖

集成测试：@SpringBootTest，启动完整上下文，测试组件间协作

· 接口测试：MockMvc(Spring)/RestAssured，测试API接口

· E2E测试：Selenium/Playwright/Cypress，模拟用户操作

## 14.2 Java 测试（JUnit 5+ Mockito）

Java

@ExtendWith(MockitoExtension.class)

class OrderServiceTest{

@Mock

private OrderMapper orderMapper;

@InjectMocks

private OrderService orderService;

@Test

void shouldCreateOrder() {

//given

Order order = new Order("item1",100);

when(orderMapper.insert(any())).thenReturn(1);

//when

boolean result = orderService.createOrder(order);

//then

assertTrue(result);

verify(orderMapper, times(1)).insert(any());

了

## 14.3 Python 测试（pytest）

Python

import pytest

from unittest.mock import patch, MagicMock

def testdataclean():

$$raw\_data=[1,None,3,-999,5]$$

$$result=clean\_data(raw\_data)$$

$$assertresult==[1,3,5]$$

assert None not in result

@patch("app.service.requests.get")

def testfetchweather(mockget):

mockget.returnvalue= MagicMock(

$$\text {status_{code}}=200$$

$\text {json=lambda:}$ $\{"temp":25\}$ 

)

result=fetchweather("station001")

$$assertresult["temp"]==25$$

## 14.4常见面试题

Q：单元测试和集成测试的区别？

A：单元测试隔离测试单个组件，Mock所有外部依赖，速度快；集成测试验证多个组件协作，启动真实环境（数据库、MQ)，速度慢但更接近真实场景。

Q:Mock和Stub的区别？

A:Stub提供固定返回值（只关心输出）,Mock还能验证调用行为（调用次数、参数等）。

# 十五、Vue 3前端

## 15.1核心特性

· Composition API: $setup()+ref/reactive/computed/watch$ ，逻辑复用靠 composables

· 响应式原理：Proxy替代Object.defineProperty，支持新增／删除属性监听

ref vs reactive:ref 包基本类型（.value访问）,reactive包对象，模板中ref自动解包

Pinia状态管理：替代Vuex，更轻量，天然TypeScript支持，无mutations

## 15.2性能优化

· 路由懒加载： $0\Rightarrow i$ mport('./views/Home.vue')

· 组件异步加载：defineAsyncComponent

v-memo：缓存模板子树，减少不必要的重渲染

shallowRef/shallowReactive：减少深层响应式开销

· 虚拟滚动：大列表用vue-virtual-scroller

## 15.3常见面试题

Q:Vue 3和Vue 2的主要区别？

A:Composition API、Proxy响应式、更好的TypeScript支持、Teleport/Suspense新组件、Fragment（多根节点）、Tree-shaking 更彻底。

Q:watch和watchEffect的区别？

A:watch需要明确指定监听源，可以拿到新旧值；watchEffect自动收集依赖，立即执行一次，适合副作用逻辑。

Q：组件通信方式？

A: props/emit、provide/inject、Pinia、事件总线（mitt）、v-model 双向绑定。

# 十六、uni-app小程序

## 16.1跨端原理

编译时把.vue文件通过条件编译转成各平台代码-小程序端转 $\text {wxml+wxss+js}$ ，H5转标准Web,APP端走weex/nvue渲染。运行时通过统一API层抹平差异。

## 16.2生命周期

· 应用级：onLaunch→onShow→onHide

· 页面级：onLoad（接收参数，只一次）→onShow（每次显示）→onReady→onHide →onUnload

· 组件级：Vue标准生命周期（setup/onMounted等）

## 16.3条件编译

JavaScript

// #ifddef MP-WEIXIN

console.log(＇仅微信小程序＇）

// #endif

// #ifndef H5

console.log('H5以外的平台＇）

// #endif

支持在js/css/template/json中使用。

**16.4小程序核心知识**

· 双线程架构：渲染层（WebView)＋逻辑层（JsCore)，通过Native中转通信

· 登录流程：wx.login(）拿code→后端换 openid+sessionkey→返回自定义token

分包加载：主包2MB限制，总包20MB,subPackages配置＋preloadRule 预下载

**setData优化**：合并更新、只传变化字段、避免大数据量

· 页面传参：URL参数、EventChannel、Pinia、Storage

## 16.5常见面试题

Q:uni-app的优缺点？

A：优点是一套代码多端运行，开发效率高，生态成熟；缺点是复杂交互和性能上限不如原生，部分平台特性需要条件编译处理。

**Q**：小程序性能优化？

**A：**分包加载、图片上CDN＋懒加载、setData精简、虚拟列表、减少不必要的WXML节点、合理使用缓存。

Q:nvue和vue页面的区别？

**A:**nvue用原生渲染引擎（weex)，性能好但CSS支持有限（只支持Flex布局），适合长列表、地图等性能敏感页面。

