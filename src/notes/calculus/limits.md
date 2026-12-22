---
public: true
title: A missing point
chapter: 1
order: 1
updated: "2026-12-22"
---

## Approaching a gap

A sensor misses one reading at $x=2$. Can the nearby readings tell us what would make a continuous graph? Consider the function

$$
f(x)=\frac{x^2-4}{x-2},\qquad x\ne 2.
$$

| Position $x$ | 1.90 | 1.99 | 2.01 | 2.10 |
| --- | ---: | ---: | ---: | ---: |
| Reading $f(x)$ | 3.90 | 3.99 | 4.01 | 4.10 |

Both columns closest to the gap suggest $4$. To see why this is inevitable, factor the numerator. Away from the gap, $f(x)=x+2$.

## How close is close enough?

> **Definition · Limit**
>
> We write $\lim_{x\to a}f(x)=L$ if for every $\varepsilon>0$ there exists a $\delta>0$ such that $0<|x-a|<\delta$ implies $|f(x)-L|<\varepsilon$.

For a tolerance of $0.01$, choosing $\delta=0.01$ works. The same argument works at every scale:

$$
\begin{aligned}
0<|x-2|&<\delta=\varepsilon,\\
|f(x)-4|&=|x+2-4|\\
&=|x-2|<\varepsilon.
\end{aligned}
$$

### Fill in the reading

Setting $f(2)=4$ now makes the function continuous. Choosing any other value leaves the limit unchanged but breaks continuity. Why does the strict inequality $0<|x-2|$ matter here?
