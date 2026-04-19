# Redis 缓存高频面试题

## 一、缓存穿透

Q：什么是缓存穿透？如何解决？

A：查询一个数据库中根本不存在的数据，请求每次都绕过缓存直接打到数据库。恶意攻击常利用这一点。

解决方案：

1. 布隆过滤器（推荐）：将所有合法 ID 预先加入布隆过滤器，请求进来先过滤，不存在的直接拦截，误判率可控制在 1% 以下

```java
// Redisson 布隆过滤器
RBloomFilter<Long> bloomFilter = redisson.getBloomFilter("userIds");
bloomFilter.tryInit(1000000L, 0.01); // 预期100万数据，1%误判率
bloomFilter.add(userId);

// 查询前先判断
if (!bloomFilter.contains(requestId)) {
    return null; // 直接拦截
}
```

2. 缓存空值：查询结果为空也缓存，设短 TTL（60s），防止同一个不存在的 key 反复穿透

```java
String value = redis.get(key);
if (value == null) {
    value = db.query(key);
    if (value == null) {
        redis.setex(key, 60, "NULL"); // 缓存空值，60秒过期
    } else {
        redis.setex(key, 3600, value);
    }
}
```

3. 接口层校验：参数合法性检查（如 ID 不能为负数），拦截明显非法请求

## 二、缓存击穿

Q：什么是缓存击穿？如何解决？

A：某个热点 key 在缓存中过期的瞬间，大量并发请求同时涌入数据库查询该 key，导致数据库压力骤增。与缓存雪崩的区别是：击穿是单个热点 key，雪崩是大量 key 同时过期。

解决方案：

1. 互斥锁（最常用）：缓存未命中时，用 SETNX 加锁，只有一个线程去查数据库并回填缓存，其他线程等待重试

```java
String value = redis.get(key);
if (value == null) {
    // 尝试加锁
    boolean locked = redis.setnx("lock:" + key, "1", 10); // 10秒超时
    if (locked) {
        try {
            value = db.query(key);
            redis.setex(key, 3600, value);
        } finally {
            redis.del("lock:" + key);
        }
    } else {
        Thread.sleep(50); // 等待后重试
        return getFromCache(key);
    }
}
```

2. 逻辑过期：不设真实 TTL，在 value 中存入逻辑过期时间。读取时发现逻辑过期，异步开线程刷新缓存，当前请求仍返回旧数据

```java
// value 结构：{ "data": "...", "expireAt": 1700000000 }
CacheData cache = redis.get(key);
if (cache.expireAt < System.currentTimeMillis()) {
    // 逻辑过期，异步刷新
    executor.submit(() -> {
        String fresh = db.query(key);
        redis.set(key, new CacheData(fresh, now + 3600));
    });
}
return cache.data; // 返回旧数据，不阻塞
```

3. 热点 key 永不过期：对于确定的热点数据，不设过期时间，由后台任务定期更新

对比：互斥锁保证强一致但有等待开销；逻辑过期无等待但短暂返回旧数据。根据业务对一致性的要求选择。

## 三、缓存雪崩

Q：什么是缓存雪崩？如何解决？

A：大量缓存 key 在同一时间集中过期，或者 Redis 服务宕机，导致所有请求直接打到数据库，数据库瞬间压力过大甚至宕机。

解决方案：

1. TTL 加随机值：给每个 key 的过期时间加一个随机偏移量，打散过期时间

```java
int baseTTL = 3600; // 基础1小时
int randomOffset = new Random().nextInt(600); // 随机0~10分钟
redis.setex(key, baseTTL + randomOffset, value);
```

2. 多级缓存：本地缓存（Caffeine/Guava）+ Redis + 数据库，即使 Redis 全挂，本地缓存仍能扛一段时间

```java
// L1: 本地缓存（Caffeine）
Cache<Striing> localCache = Caffeine.newBuilder()
    .maximumSize(10000)
    .expireAfterWrite(5, TimeUnit.MINUTES)
    .build();

// 查询链路：本地缓存 → Redis → 数据库
String value = localCache.getIfPresent(key);
if (value == null) {
    value = redis.get(key);
    if (value == null) {
        value = db.query(key);
        redis.setex(key, 3600, value);
    }
    localCache.put(key, value);
}
```

3. Redis 高可用：Sentinel 哨兵模式或 Cluster 集群，避免单点故障

4. 熔断降级：Sentinel/Hystrix 限流保护数据库，返回兜底数据或排队等待

5. 缓存预热：系统上线前或大促前，提前将热点数据加载到缓存

## 四、缓存与数据库一致性

Q：如何保证缓存和数据库的数据一致性？

A：核心策略是 Cache Aside Pattern（旁路缓存模式）：

读操作：先查缓存 → 命中直接返回 → 未命中查数据库 → 写入缓存

写操作：先更新数据库 → 再删除缓存（不是更新缓存）

为什么是"删缓存"而不是"更新缓存"？
- 避免并发写导致缓存和数据库不一致
- 懒加载思想：下次读取时再重建缓存，避免无效更新

延迟双删：解决并发读写场景下的短暂不一致

```java
// 1. 先删缓存
redis.del(key);
// 2. 更新数据库
db.update(data);
// 3. 延迟再删一次（等待读请求可能回填的旧数据）
executor.schedule(() -> redis.del(key), 500, TimeUnit.MILLISECONDS);
```

为什么不能先删缓存再更新数据库（不做延迟双删）？
- 线程A删缓存 → 线程B读缓存未命中 → 线程B查数据库（旧值）→ 线程B写缓存（旧值）→ 线程A更新数据库 → 缓存中是旧值，不一致

强一致方案：分布式锁（读写互斥）或 Canal 监听 binlog 异步更新缓存。

## 五、Redis 过期策略与内存淘汰

Q：Redis 的过期策略和内存淘汰机制？

A：

过期策略（两种结合）：
- 惰性删除：访问 key 时检查是否过期，过期则删除。优点是 CPU 友好，缺点是可能大量过期 key 堆积
- 定期删除：每 100ms 随机抽取一批 key 检查过期，删除已过期的。如果过期比例 > 25%，继续抽取

内存淘汰策略axmemory-policy`）：
| 策略 | 说明 |
|------|------|
| noeviction | 不淘汰，内存满时写入报错（默认） |
| allkeys-lru | 所有 key 中淘汰最近最少使用的（推荐） |
| allkeys-lfu | 所有 key 中淘汰最不经常使用的（Redis 4.0+） |
| volatile-lru | 仅在设了过期时间的 key 中淘汰 LRU |
| volatile-ttl | 淘汰 TTL 最短的 key |
| allkeys-random | 随机淘汰 |

生产建议：一般用 `allkeys-lru`，如果有明确的热点数据用 `allkeys-lfu`。

## 六、Redis 大 Key 问题

Q：什么是大 Key？如何发现和处理？

A：大 Key 指 value 占用内存过大的 key。参考标准：String 类型 > 10KB，Hash/List/Set/ZSet 元素数 > 5000。

危害：
- 内存不均：Cluster 模式下导致数据倾斜
- 阻塞：大 Key 的读写、删除都可能阻塞 Redis（单线程）
- 网络带宽：大 value 传输占用带宽

发现方式：
```bash
# 扫描大 Key
redis-cli --bigkeys

# 更精确：memory usage 命令
redis-cli memory usage mykey
```

处理方案：
- 拆分：大 Hash 按字段分组拆成多个小 Hash，大 List 分页存储
- 压缩：String 类型可以 gzip 压缩后存储
- 异步删除：用 `UNLINK` 替代 `DEL`（Redis 4.0+），后台线程异步释放内存
- 设置合理过期时间：避免大 Key 长期占用内存

## 七、Redis 分布式锁

Q：Redis 分布式锁的实现和注意事项？

A：

基本实现：
```bash
# 加锁（原子操作）
SET lock_key unique_value NX EX 30

# 释放锁（Lua 脚本保证原子性）
if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
end
return 0
```

关键注意点：
1. 必须设过期时间（EX），防止持锁进程崩溃导致死锁
2. value 用唯一标识（UUID），释放时校验，防止误删别人的锁
3. 释放锁必须用 Lua 脚本，保证"判断+删除"的原子性
4. 业务执行时间可能超过锁过期时间 → 用 Redisson 看门狗自动续期（默认每 10 秒续期到 30 秒）

Redisson 实现（生产推荐）：
```java
RLock lock = redisson.getLock("orderLock");
try {
    // 尝试加锁，最多等待3秒，锁自动过期30秒
    if (lock.tryLock(3, 30, TimeUnit.SECONDS)) {
        // 业务逻辑（看门狗会自动续期）
        doBusinessLogic();
    }
} finally {
    lock.unlock();
}
```

RedLock（多节点）：在多个独立 Redis 实例上加锁，超过半数成功才算加锁成功。解决单节点故障问题，但实现复杂，争议较大（Martin Kleppmann vs Antirez 之争），实际项目中用得不多。
