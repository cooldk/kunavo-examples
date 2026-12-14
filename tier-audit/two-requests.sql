-- claude-haiku-5-5 | fresh input only | prices in micro-USD per million
WITH rates(cut, i0, o0, i1, o1) AS (
  VALUES (100000, 70000, 350000, 350000, 1750000)
), calls(scenario, n, x, y) AS (
  VALUES ('A', 1, 100000, 1000), ('A', 2, 100000, 1000),
         ('B', 1, 99999, 1000), ('B', 2, 100001, 1000)
), priced AS (
  SELECT scenario, n, x, y,
         CASE WHEN x > cut THEN x * i1 + y * o1
                           ELSE x * i0 + y * o0 END AS pico_usd
  FROM calls CROSS JOIN rates
)
SELECT scenario, sum(x) AS inputs, sum(y) AS outputs,
       sum(pico_usd) AS pico_usd,
       printf('%.12f', sum(pico_usd) / 1.0e12) AS usd
FROM priced GROUP BY scenario ORDER BY scenario;
