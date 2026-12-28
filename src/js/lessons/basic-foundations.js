(function (CSLab) {
  'use strict';
  Object.assign(CSLab.guidedLessons || (CSLab.guidedLessons = {}), {
    "linear-enumeration": {
      "study": {
        "analogy": "质检带上的零件对应数组项，合格计数器对应命中数",
        "limit": "工人可抽样，精确统计必须逐项判定",
        "mistakes": [
          "首个 7 命中就停？[7,7] 会漏一项，计数需扫到末尾",
          "最大值从零起？[-3] 会误报 0，应用首个命中初始化"
        ],
        "question": "空表的最小值是多少？",
        "reason": "没有命中值，因此最小值未定义。",
        "modes": {
          "default": {
            "cost": "n 项各做一次常数时间的筛选，时间 O(n)，仅保留计数与两端值，额外空间 O(1)",
            "start": "在 [3,7,7] 中查等于 7 的项，计数从 0 开始",
            "turn": "跳过 3，首个 7 同时给出上下界",
            "result": "命中 2 次，最小最大均为 7",
            "meaning": "累加命中",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "        ++result->count;",
              "python.templateCode": "        result = count + 1, min(low, value), max(high, value)"
            }
          }
        }
      },
      "concept": "从左到右逐项核对条件：处理下标 i 前，计数和最值只覆盖 [0, i) 内的命中项。首个命中值才能初始化最值；未命中时只推进下标。需要全部统计时，即使早早遇到目标也要扫描余项。",
      "implementations": [
        {
          "name": "一趟同时统计",
          "cost": "O(n) 时间，O(1) 额外空间",
          "tradeoff": "只求计数和最值，不留命中明细。"
        },
        {
          "name": "先保留结果，再分别统计",
          "cost": "O(n) 时间，O(k) 额外空间",
          "tradeoff": "k 是命中数；当后续还要打印、排序这批结果时，保留它们才有意义。"
        },
        {
          "name": "只找首个命中",
          "cost": "最好 O(1)，最坏 O(n)",
          "tradeoff": "找到即可停，但不能用来回答共有几项。"
        }
      ],
      "exercise": {
        "title": "找出值至少为 3 的项",
        "prompt": "在混合数值预设 [2, 8, 3, -1, 3, 5] 上算命中数和最值。",
        "steps": [
          "2 不满足；8 是首个命中，计数为 1，最小与最大都设为 8。",
          "3 命中后最小值变为 3；-1 跳过；随后 3、5 都命中。",
          "命中为 [8, 3, 3, 5]，最终为计数 4、最小 3、最大 8。"
        ]
      },
      "checks": [
        {
          "question": "把最大值初始为 0，扫描 [-5, -1] 且全命中，会发生什么？",
          "answer": "会错误返回最大值 0。可以用首次命中初始化，并单独表示无结果。"
        },
        {
          "question": "把条件改为“等于 3”，结果是什么？",
          "answer": "命中两次，最小值和最大值均为 3。"
        }
      ]
    },
    "simulation-recurrence": {
      "study": {
        "analogy": "棋盘上的棋子对应位置，走子卡对应移动指令",
        "limit": "棋子可以被人抬过墙，本例每次只能走一格",
        "mistakes": [
          "撞墙就停机？右边有墙时 RD 仍可下行，拒绝的只是一条指令",
          "逆推仍做加法？末两项 5、8 再往前应为 3，用后项减前项"
        ],
        "question": "没有移动卡会到哪里？",
        "reason": "仍在起点，因为没有触发状态转移。",
        "modes": {
          "simulation": {
            "cost": "m 条指令各查一次边界或障碍，时间 O(m)，坐标额外 O(1)，保留轨迹需 O(m)",
            "start": "2×2 方格右上有墙，从左上 (0,0) 走 RD",
            "turn": "R 被挡，位置不变",
            "result": "D 到达 (1,0)",
            "meaning": "检查落点通行条件",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "            nc < static_cast<int>(grid[nr].size()) && grid[nr][nc] == 0) {",
              "python.templateCode": "        if 0 <= nr < len(grid) and 0 <= nc < len(grid[nr]) and grid[nr][nc] == 0:"
            }
          },
          "recurrence": {
            "cost": "长度 n 的表每格读两个已知数，时间 O(n)，存整表空间 O(n)，仅求末项可滚动至 O(1)",
            "start": "顺推 4 项，先填 2、3",
            "turn": "第三项取和为 5",
            "result": "末项为 3+5=8",
            "meaning": "组合两个已知项",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "        f[index(k)] = backward ? far - near : near + far;",
              "python.templateCode": "        values[index(k)] = far - near if backward else near + far"
            }
          }
        }
      },
      "concept": "模拟让当前状态按事件推进；递推把一项写成已知项的函数。两者都先定义初值和状态。模拟遇障碍或越界时只消耗指令，位置不变；递推的行进方向由依赖关系决定。",
      "implementations": [
        {
          "name": "逐条模拟网格指令",
          "cost": "k 条指令 O(k)，仅保留坐标 O(1)",
          "tradeoff": "先算候选位置、验证，再提交状态；若要回放，另存轨迹。"
        },
        {
          "name": "斐波那契顺推",
          "cost": "n 项 O(n)，只留相邻两项 O(1)",
          "tradeoff": "要输出或回看全表则需要 O(n) 空间。"
        },
        {
          "name": "已知右端两项逆推",
          "cost": "n 项 O(n)",
          "tradeoff": "依赖已经填入的右侧两个值：F[i]=F[i+2]−F[i+1]。"
        }
      ],
      "exercise": {
        "title": "绕障碍网格：失败的移动也算一步",
        "prompt": "行列从 0 起，网格各行是 [0,0,1]、[1,0,0]、[0,0,0]。从 (0,0) 执行 RRDDLU。",
        "steps": [
          "第一个 R 到 (0,1)；第二个 R 会进入障碍 (0,2)，仍留在 (0,1)。",
          "两次 D 依次到 (1,1)、(2,1)，L 到 (2,0)。",
          "U 要进入障碍 (1,0)，最终位置仍是 (2,0)。"
        ]
      },
      "checks": [
        {
          "question": "已知 F[3]=2、F[4]=3，逆推 F[2] 为多少？",
          "answer": "F[2]=F[4]−F[3]=1。"
        },
        {
          "question": "把障碍格先写入当前位置，随后发现无效，会有什么风险？",
          "answer": "后续指令可能在错误状态上继续。先验证候选位置，再更新当前坐标。"
        }
      ]
    },
    "big-integer": {
      "study": {
        "analogy": "算盘的一档对应十进制位，满十拨向左档对应进位",
        "limit": "算盘档数固定，数组可另开最高位",
        "mistakes": [
          "按字符串长短判大小？009 小于 10，要先去前导零",
          "只保留原位数？99 加 1 会丢掉最高位，应再写 1 得 100"
        ],
        "question": "能除以零吗？",
        "reason": "不能，没有唯一满足余数范围的商。",
        "modes": {
          "add": {
            "cost": "n 为较长串位数，逐列进位至多 n+1 次，时间 O(n)，结果缓冲 O(n)，进位额外 O(1)",
            "start": "78 加 26，初始进位 0",
            "turn": "个位 14 留 4 进 1",
            "result": "十位满十，再添一位得 104",
            "meaning": "逐列相加",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "        int x = digit(a, i) + digit(b, i) + carry;",
              "python.templateCode": "        carry, d = divmod(digit(a, i) + digit(b, i) + carry, 10)"
            }
          },
          "subtract": {
            "cost": "较长串 n 位，比绝对值再借位各扫一次，时间 O(n)，差的缓冲 O(n)，借位额外 O(1)",
            "start": "81 减 39，先定正号",
            "turn": "1 减 9 借十得 2",
            "result": "十位 8−1−3=4，结果 42",
            "meaning": "减去借位",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "        int x = large[i] - digit(small, i) - borrow;",
              "python.templateCode": "        x = d - digit(small, i) - borrow"
            }
          },
          "multiply": {
            "cost": "两串 n 和 m 位，逐对累乘共 nm 次，时间 O(nm)，暂存 n+m 列额外 O(n+m)",
            "start": "17 乘 23，乘积槽清零",
            "turn": "个位 21，十位 17，百位 2，尚未进位",
            "result": "进位后为 391",
            "meaning": "按位权累积",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "        for (std::size_t j = 0; j < b.size(); ++j) out[i + j] += a[i] * b[j];",
              "python.templateCode": "            out[i + j] += x * y"
            }
          },
          "divide": {
            "cost": "被除数 n 位，正除数及余数运算可放进机器字时每位一次试商，时间 O(n)，商占 O(n)，额外 O(1)",
            "start": "83 除以 7，余数初始 0",
            "turn": "先取 8 商 1 余 1，再看 13",
            "result": "商 11 余 6",
            "meaning": "逐位试商",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "        out[i - 1] = rem / divisor;",
              "python.templateCode": "        out[i], rem = divmod(rem * 10 + a[i], divisor)"
            }
          }
        }
      },
      "concept": "整数太长时，输入先保留为字符串，再按十进制拆成数位。加减乘从低位向高位传进位或借位；除法从高位向低位传余数。不要先把整个字符串转成可能丢精度的普通数值类型。",
      "implementations": [
        {
          "name": "逐位加减",
          "cost": "O(max(n,m))",
          "tradeoff": "补齐缺位、逐位处理；减法可先比较绝对值，较大者减较小者后补符号。"
        },
        {
          "name": "竖式乘法",
          "cost": "O(nm) 时间、O(n+m) 空间",
          "tradeoff": "让每一对数位贡献到相应位权，整理进位；n、m 是位数。"
        },
        {
          "name": "长除法：高精度数 ÷ 普通正整数",
          "cost": "O(n)，除数与中间余数可装入选用的数值类型",
          "tradeoff": "每一位只带上上一位余数，不用先转整串。"
        }
      ],
      "exercise": {
        "title": "长除法 1205 ÷ 12",
        "prompt": "顺着数字 1、2、0、5 逐位计算商与余数。",
        "steps": [
          "先用 1÷12，商位 0、余 1；接下来的 2 使部分值为 12，写商位 1、余 0。",
          "读入 0 和 5，各写商位 0，最后余数为 5。",
          "商位是 0100，去前导零得到商 100；核对 12×100+5=1205，且 5<12。"
        ]
      },
      "checks": [
        {
          "question": "9999+1 最后一轮的进位该去哪？",
          "answer": "数组最高位处理后还剩进位 1，需要追加为新的最高位，得到 10000。"
        },
        {
          "question": "为什么长除法要从最高位开始？",
          "answer": "前一段的余数乘 10 后和下一位组成新的部分被除数；从个位开始无法得到这个前缀余数。"
        }
      ]
    },
    "recursion-divide-conquer": {
      "study": {
        "analogy": "分账单对应拆分区间，小组上报的小计对应递归返回值",
        "limit": "现实中能多人并行，示例在一条调用栈上依次处理",
        "mistakes": [
          "左右都含中点？两项区间会重复第一项，右边应从中点加一开始",
          "把空积写成零？0! 应为 1，否则连乘被清零"
        ],
        "question": "空段求和返回什么？",
        "reason": "返回 0，才不会改变另一段的小计。",
        "modes": {
          "recursion": {
            "cost": "参数 n 每次减一，机器整数不溢出时乘法共 O(n)，时间与调用栈空间均为 O(n)",
            "start": "求 4!，先挂起乘 4",
            "turn": "降到 1 返回 1，逐层乘 2、3",
            "result": "根调用得 24",
            "meaning": "继续求较小阶乘",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "    return n * factorial(n - 1);",
              "python.templateCode": "    return n * factorial(n - 1)"
            }
          },
          "divide-conquer": {
            "cost": "n 项对半拆，约 n 个叶和 n−1 次合并，时间 O(n)，深度决定额外栈 O(log n)",
            "start": "求 [2,3,4] 全段和",
            "turn": "左段 2+3=5，右段只有 4",
            "result": "合并为 9",
            "meaning": "按中点拆分",
            "trigger": "4",
            "anchors": {
              "cpp.templateCode": "    int mid = left + (right - left) / 2;",
              "python.templateCode": "    mid = left + (right - left) // 2"
            }
          }
        }
      },
      "concept": "一次递归要说明当前子问题、基例和如何让输入变小。分治还要检查各子区间不重叠、全覆盖，以及怎样合并返回值；把问题切成两半只会降低深度，不会自动减少总工作量。",
      "implementations": [
        {
          "name": "阶乘：线性递归",
          "cost": "O(n) 时间、O(n) 调用栈",
          "tradeoff": "每层只调用 n−1，返回时乘 n；用循环可把额外空间降到 O(1)。"
        },
        {
          "name": "区间求和：二分递归",
          "cost": "O(n) 时间、O(log n) 调用栈",
          "tradeoff": "每个元素仍访问一次；适合练习分解与合并。"
        },
        {
          "name": "区间求和：单趟累加",
          "cost": "O(n) 时间、O(1) 额外空间",
          "tradeoff": "只求一次总和时直接循环更简单。"
        }
      ],
      "exercise": {
        "title": "手画二分求和返回树",
        "prompt": "取预设 [6, 2, 3, -1, 8, 0, 4, 1]，用闭区间 [l,r] 表示递归参数。",
        "steps": [
          "将 [0,7] 分成 [0,3] 与 [4,7]，继续拆直到单项；空区间的基例返回 0。",
          "相邻两项的和依次为 8、2、8、5，左右半段返回 10、13。",
          "根调用返回 10+13=23；栈只保留当前调用路径。"
        ]
      },
      "checks": [
        {
          "question": "为什么不能递归 [l, mid] 和 [mid, r]？",
          "answer": "mid 被算两次；两项时其中一个区间可能没有缩小，导致递归不终止。右区间应从 mid+1 开始。"
        },
        {
          "question": "空间是 O(log n)，时间可否也写成 O(log n)？",
          "answer": "不行。任意时刻栈深对数级，但两个子区间都要访问，总时间仍是线性。"
        }
      ]
    },
    "simple-sorting": {
      "study": {
        "analogy": "排队者对应记录，胸前的号码对应排序键",
        "limit": "现实中同号者可随意换位，稳定排序必须保留他们的次序",
        "mistakes": [
          "相等也交换？两个同号人会颠倒，稳定冒泡只换严格逆序",
          "一对没换就停？[1,3,2] 后面仍逆序，须整趟无交换"
        ],
        "question": "只有一人要比较几次？",
        "reason": "零次，不存在相邻对。",
        "modes": {
          "bubble": {
            "cost": "n 项逐趟比较邻项，最坏时间 O(n²)，有序时整趟无交换即停为 O(n)，额外 O(1)",
            "start": "[3,1,2] 从左比较",
            "turn": "交换 3 和 1，再将 3 推到尾部",
            "result": "下一趟不换，得 [1,2,3]",
            "meaning": "邻项交换，库只保证排序结果",
            "trigger": "3",
            "anchors": {
              "cpp.customCode": "            std::swap(a[i], a[i + 1]);",
              "python.customCode": "                a[i], a[i + 1] = a[i + 1], a[i]",
              "cpp.builtinCode": "    std::stable_sort(records.begin(), records.end(), [](const auto& a, const auto& b) {",
              "python.builtinCode": "    ordered = sorted(records, key=lambda record: record[0])"
            }
          },
          "selection": {
            "cost": "n 项依次扫描后缀，比较数固定为 n(n−1)/2，时间 O(n²)，额外 O(1)",
            "start": "[3,2,1] 先找最小",
            "turn": "1 与首项 3 对换",
            "result": "后两项已顺序，得 [1,2,3]",
            "meaning": "安放最小项，稳定库排序不复现交换",
            "trigger": "3",
            "anchors": {
              "cpp.customCode": "        if (min != i) std::swap(a[i], a[min]);",
              "python.customCode": "            a[i], a[minimum] = a[minimum], a[i]",
              "cpp.builtinCode": "    std::stable_sort(records.begin(), records.end(), [](const auto& a, const auto& b) {",
              "python.builtinCode": "    ordered = sorted(records, key=lambda record: record[0])"
            }
          },
          "insertion": {
            "cost": "n 项逐个插入，逆序时左移总计 O(n²) 时间，已排序仅 O(n)，额外 O(1)",
            "start": "[2,3,1] 从首项建前缀",
            "turn": "3 已就位，1 连过两项",
            "result": "有序前缀扩成 [1,2,3]",
            "meaning": "向左插入，库调用只给结果",
            "trigger": "3",
            "anchors": {
              "cpp.customCode": "            std::swap(a[j - 1], a[j]);  // 向左插入有序前缀",
              "python.customCode": "            a[j - 1], a[j] = a[j], a[j - 1]",
              "cpp.builtinCode": "    std::stable_sort(records.begin(), records.end(), [](const auto& a, const auto& b) {",
              "python.builtinCode": "    ordered = sorted(records, key=lambda record: record[0])"
            }
          }
        }
      },
      "concept": "三种排序的差别在于一趟结束后哪部分已经确定：冒泡固定后缀最大项；选择固定前缀最小项；插入把当前项放到已排序前缀中，但这个前缀还会继续变化。",
      "implementations": [
        {
          "name": "冒泡（可提前退出）",
          "cost": "最好 O(n)，最坏 O(n²)；空间 O(1)",
          "tradeoff": "交换相邻逆序项；相等时不交换便保持稳定。"
        },
        {
          "name": "直接选择",
          "cost": "最好、最坏都是 O(n²)，交换至多 n−1 次",
          "tradeoff": "每趟扫描剩余区间；交换版通常不稳定。"
        },
        {
          "name": "直接插入",
          "cost": "最好 O(n)，最坏 O(n²)；空间 O(1)",
          "tradeoff": "近乎有序时移动少；只移动严格大于当前项的元素可保持稳定。"
        }
      ],
      "exercise": {
        "title": "看同键记录会不会换顺序",
        "prompt": "键相等但标签不同：输入 [2a, 2b, 1]，只按数字升序。",
        "steps": [
          "选择排序第一趟把 1 和 2a 交换，得 [1, 2b, 2a]，两条 2 的相对顺序反了。",
          "插入排序先保留等键前缀 [2a, 2b]，再把 1 插到前面，得到 [1, 2a, 2b]。",
          "冒泡只交换相邻逆序对，两条 2 不直接互换，最终也保留 2a、2b 的顺序。"
        ]
      },
      "checks": [
        {
          "question": "已经升序时，为什么选择排序还要二次方比较？",
          "answer": "每一趟仍要扫描余下元素来确认最小值；不交换不代表不比较。"
        },
        {
          "question": "插入排序在移动条件中用 ≥ 会破坏什么？",
          "answer": "等键旧记录也会右移，让新到的等键记录跑到前面，稳定性不再保证。"
        }
      ]
    },
    "merge-sort": {
      "study": {
        "analogy": "两支按成绩排好的队伍对应左右段，两个领队对应读取指针",
        "limit": "人能自行让位，数组归并需缓冲未写回的记录",
        "mistakes": [
          "相等先取右边？左右各有一个 2 会颠倒原序，应先取左边",
          "右边胜出只加一？[3,4] 对 [1] 新增两对，要计左段剩余数"
        ],
        "question": "空段产生逆序吗？",
        "reason": "不会，至少需要两个下标。",
        "modes": {
          "default": {
            "cost": "n 项对半分至单项，约 log n 层各读写 n 项，时间 O(n log n)，额外缓冲 O(n)，栈 O(log n)",
            "start": "[3,4,1] 左右分为 [3,4] 与 [1]",
            "turn": "1 先出，跨段逆序加 2",
            "result": "结果 [1,3,4]，共 2 对",
            "meaning": "计入跨段逆序，库排序不计对数",
            "trigger": "5",
            "anchors": {
              "cpp.customCode": "            inversions += mid - i + 1;",
              "python.customCode": "                inversions += mid - i + 1",
              "cpp.builtinCode": "    std::stable_sort(records.begin(), records.end(), [](const auto& a, const auto& b) {",
              "python.builtinCode": "    ordered = sorted(records, key=lambda record: record[0])"
            }
          }
        }
      },
      "concept": "归并前先保证左右半段各自有序，再比较两段当前最小未取项。等键时取左边可保持稳定；当右边当前项严格更小时，左半段全部未取元素都比它大，可同时累计跨两段的逆序对。",
      "implementations": [
        {
          "name": "自顶向下，两段合并",
          "cost": "O(n log n) 时间、O(n) 辅助数组，另有 O(log n) 栈",
          "tradeoff": "递归结构清楚；让一份辅助数组复用，避免层层复制。"
        },
        {
          "name": "自底向上，迭代归并",
          "cost": "O(n log n) 时间、O(n) 辅助数组",
          "tradeoff": "先合并两段长度 1，再长度 2、4、8；没有递归栈，注意尾段不够成对。"
        }
      ],
      "exercise": {
        "title": "同时合并和数逆序对",
        "prompt": "两段已分别排好：[2a, 5] 和 [1, 2b, 4]。求合并结果与跨段逆序对数。",
        "steps": [
          "取 1：它小于左段两项，增加 2。再遇 2a 与 2b 等值，先取 2a，不增加。",
          "之后取 2b 和 4，每次都小于左段仅剩的 5，各增加 1。",
          "结果 [1, 2a, 2b, 4, 5]；跨段总数 4。原半段各自的逆序对需另外在递归中计入。"
        ]
      },
      "checks": [
        {
          "question": "等键时先取右侧，升序还对吗？",
          "answer": "数值顺序仍正确，但右段同键会跑到左段同键之前，不能保证稳定。"
        },
        {
          "question": "为什么遇到右边更小不只加 1？",
          "answer": "左段已排序，左侧当前项以及其后的全部未取元素都比该右项更大。"
        }
      ]
    },
    "quick-sort": {
      "study": {
        "analogy": "分拣台的标尺对应枢轴，两侧料箱对应划分出的区间",
        "limit": "料箱里可以乱放，递归还要继续整理每个非平凡区间",
        "mistakes": [
          "两套边界通用？Hoare 分 [2,1] 得边界 0，左段包含它，须按分割点切",
          "等值就停着不动？[3,3] 会循环，双向扫描交换后还要推进"
        ],
        "question": "单元素要选枢轴吗？",
        "reason": "不用，区间已自然有序。",
        "modes": {
          "lomuto": {
            "cost": "n 项末值划分每层线性扫描，随机排列且键互异时平均 O(n log n)，有序时最坏 O(n²)，递归栈平均 O(log n) 最坏 O(n)",
            "start": "[3,1,2] 选末项 2",
            "turn": "扫描后 1 站到左端",
            "result": "枢轴放到下标 1 得 [1,2,3]",
            "meaning": "枢轴归位，库不承诺划分策略",
            "trigger": "5",
            "anchors": {
              "cpp.customCode": "    std::swap(a[i], a[right]);",
              "python.customCode": "    a[i], a[right] = a[right], a[i]",
              "cpp.builtinCode": "    std::sort(values.begin(), values.end());  // 标准库排序接口",
              "python.builtinCode": "    ordered = sorted(records, key=lambda record: record[0])"
            }
          },
          "hoare": {
            "cost": "n 项双端扫描一轮 O(n)，划分均衡时间 O(n log n)，极端偏斜 O(n²)，递归栈从 O(log n) 到 O(n)",
            "start": "[2,1] 取左中值 2",
            "turn": "两端交换后指针交错",
            "result": "边界为 0，结果 [1,2]",
            "meaning": "交换错侧记录，库隐藏划分",
            "trigger": "5",
            "anchors": {
              "cpp.customCode": "        std::swap(a[i], a[j]);",
              "python.customCode": "        a[i], a[j] = a[j], a[i]",
              "cpp.builtinCode": "    std::sort(values.begin(), values.end());  // 标准库排序接口",
              "python.builtinCode": "    ordered = sorted(records, key=lambda record: record[0])"
            }
          }
        }
      },
      "concept": "快速排序先分区，再对子区间递归。Lomuto 把基准记录放进一个确定位置；Hoare 返回边界，基准记录未必处在边界。必须用分区约定决定下一层区间，否则可能重复处理甚至一直不缩小。",
      "implementations": [
        {
          "name": "Lomuto（末项作基准）",
          "cost": "每层扫描 O(n)；通常 O(n log n)，最坏 O(n²)",
          "tradeoff": "分区后跳过基准记录，递归 [l,p−1]、[p+1,r]。大量等键会偏斜。"
        },
        {
          "name": "Hoare（双指针）",
          "cost": "每层扫描 O(n)；通常 O(n log n)，最坏 O(n²)",
          "tradeoff": "边界 p 不表示基准已归位，递归 [l,p] 和 [p+1,r]。"
        },
        {
          "name": "三路划分",
          "cost": "每层 O(n)，等键段可整段跳过",
          "tradeoff": "重复键多时更合适；需维护小于、等于、大于三区。"
        }
      ],
      "exercise": {
        "title": "用 Lomuto 手做第一轮",
        "prompt": "处理 [4, 2, 4, 1, 3]，末项 3 作基准，扫描时把 ≤3 的项换到前面。",
        "steps": [
          "第一个 4 不动；见到 2，将它换到位置 0，数组为 [2,4,4,1,3]。",
          "下一项 4 跳过；见到 1，将它换到位置 1，得 [2,1,4,4,3]。",
          "将末项基准换入位置 2，得 [2,1,3,4,4]；3 已到最终位置，左右两段继续排序。"
        ]
      },
      "checks": [
        {
          "question": "基准在每轮都是最小值，会怎样？",
          "answer": "子区间大小呈 n−1、n−2……；总时间 O(n²)，普通递归栈最坏 O(n)。"
        },
        {
          "question": "Hoare 分区返回 p 后，能用 [l,p−1]、[p+1,r] 吗？",
          "answer": "不能直接套用。p 是两段分界而非已归位的基准，跳过它可能遗漏元素。"
        }
      ]
    },
    "linear-sorting": {
      "study": {
        "analogy": "邮件上的邮编对应键，分拣格对应桶",
        "limit": "邮局能临时加架，计数表却受最大最小键差限制",
        "mistakes": [
          "用原值当下标？−2 可能越界或读到末格，应先减最小值",
          "第二轮随意收桶？12 和 11 同十位会丢掉个位次序，应稳定收集"
        ],
        "question": "全都等于 4 时要几个计数槽？",
        "reason": "一个，因为最大最小值相同。",
        "modes": {
          "counting": {
            "cost": "n 项、键域宽 k，计数和前缀再分发，时间与额外空间 O(n+k)，只适合紧凑整数键",
            "start": "[−1,1,−1] 偏移后键为 0、2、0",
            "turn": "频次 [2,0,1] 转前缀 [2,2,3]",
            "result": "逆向放置得 [−1,−1,1]",
            "meaning": "统计偏移键",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "    for (int x : a) ++counts[x - *lo];",
              "python.templateCode": "        counts[x - lo] += 1"
            }
          },
          "bucket": {
            "cost": "n 项分 b 桶，均匀且 b 接近 n 时平均时间 O(n+b)，聚集时桶内插入最坏 O(n²)，额外 O(n+b)",
            "start": "[3,0,2] 取桶宽 2",
            "turn": "0 单独入首桶，3 与 2 在次桶交换",
            "result": "按桶收回 [0,2,3]",
            "meaning": "按区间分桶",
            "trigger": "2",
            "anchors": {
              "cpp.templateCode": "    for (int x : a) buckets[(x - *lo) / width].push_back(x);",
              "python.templateCode": "        buckets[(x - lo) // width].append(x)"
            }
          },
          "radix": {
            "cost": "n 项按 d 位、基数 b 稳定分发，每位遍历记录与桶，时间 O(d(n+b))，额外 O(n+b)",
            "start": "[12,2,11] 从个位开始",
            "turn": "个位稳定收集得 [11,12,2]",
            "result": "十位收集得 [2,11,12]",
            "meaning": "按当前数位分发",
            "trigger": "3",
            "anchors": {
              "cpp.templateCode": "        for (int x : a) bins[(x + offset) / place % 10].push_back(x);",
              "python.templateCode": "            bins[(x + offset) // place % 10].append(x)"
            }
          }
        }
      },
      "concept": "这一类排序用整数键的值域、范围或数位来决定元素位置。先分清 n（元素数）、k（最大键减最小键加一）、b（桶或进制大小）、d（要处理的数位数）；“线性”依赖这些参数与数据分布。",
      "implementations": [
        {
          "name": "稳定计数排序",
          "cost": "O(n+k) 时间、O(n+k) 空间",
          "tradeoff": "值域窄且整数键可映射到下标；负数用键减最小值偏移。"
        },
        {
          "name": "桶排序（桶内插入）",
          "cost": "O(n+b+Σmᵢ²) 上界，mᵢ 为第 i 桶项数",
          "tradeoff": "较均匀且桶数合适时快；所有值挤一桶时，瓶颈退化成桶内排序。"
        },
        {
          "name": "最低位优先基数排序",
          "cost": "O(d(n+b)) 时间、O(n+b) 空间",
          "tradeoff": "逐位分配；每趟须稳定，才能保留已经排好的低位顺序。"
        }
      ],
      "exercise": {
        "title": "用计数排序处理负数和重复键",
        "prompt": "对 [2, −1a, 2, −1b, 0] 按整数键稳定排序。",
        "steps": [
          "最小键为 −1，最大键为 2；键 −1、0、1、2 的频次是 [2,1,0,2]。",
          "求前缀和 [2,3,3,5]，它表示各键组的末尾后一位；从右往左读，先递减对应累计数，再写入该位置。",
          "−1b 先写入下标 1，−1a 后写入下标 0；结果 [−1a,−1b,0,2,2]。"
        ]
      },
      "checks": [
        {
          "question": "只排 [0, 1000000000]，为什么不直接使用计数排序？",
          "answer": "两条记录却要为十亿量级的值域付出空间与扫描成本。"
        },
        {
          "question": "基数排序某一趟不稳定，能否指望后面补回来？",
          "answer": "不能保证。较高位相同的项可能在这一趟打乱已有低位顺序。"
        }
      ]
    },
    "heap-sort": {
      "study": {
        "analogy": "奖台顶位对应堆根，候补赛区对应左右子树",
        "limit": "赛区内部也有冠军，但两区选手之间没有全序",
        "mistakes": [
          "堆就是升序表？[9,3,7] 满足大根堆但不是升序，只能确定根最大",
          "取走最大值仍扫尾格？[2,1] 会把 2 换回去，须先缩堆"
        ],
        "question": "空堆能取冠军吗？",
        "reason": "不能，没有合法根下标。",
        "modes": {
          "default": {
            "cost": "n 项自底建堆按高度求和 O(n)，反复取顶并下沉最坏 O(n log n)，迭代额外 O(1)，Python 库副本 O(n)",
            "start": "[1,3,2] 建大根堆",
            "turn": "根 3 换到尾部，剩余重新下沉",
            "result": "再次取顶得 [1,2,3]",
            "meaning": "取顶缩堆，Python 库用小根堆另存结果",
            "trigger": "6",
            "anchors": {
              "cpp.customCode": "        std::swap(a[0], a[end]);",
              "python.customCode": "        a[0], a[end] = a[end], a[0]",
              "cpp.builtinCode": "    std::sort_heap(values.begin(), values.end());",
              "python.builtinCode": "    return [heapq.heappop(heap) for _ in range(len(heap))]"
            }
          }
        }
      },
      "concept": "把数组按下标解释为完全二叉树：下标 i 的孩子在 2i+1、2i+2。构造最大堆后，把堆顶交换到未排序区末尾，每次缩小堆的边界，只在剩余前缀下沉堆顶。",
      "implementations": [
        {
          "name": "自底向上下沉建堆",
          "cost": "建堆 O(n)，提取阶段最坏 O(n log n)",
          "tradeoff": "从最后一个非叶节点往前修；此时两个子树都已成堆。"
        },
        {
          "name": "逐项入堆建堆",
          "cost": "建堆最坏 O(n log n)",
          "tradeoff": "每个新元素放到尾端再向上调；适用于元素逐个到来。"
        },
        {
          "name": "原地堆排序",
          "cost": "最坏 O(n log n)，迭代下沉额外 O(1)",
          "tradeoff": "空间小；跨位置交换可能改变同键记录的相对顺序，不保证稳定。"
        }
      ],
      "exercise": {
        "title": "看清堆区和已排序后缀",
        "prompt": "输入 [3,1,4,2]，按常规最大堆下沉建堆后升序排序。",
        "steps": [
          "先处理下标 1：交换 1 与子节点 2；再处理下标 0：最大子节点 4 上移，得到堆 [4,2,3,1]。",
          "交换堆顶 4 与末项 1，此时 [1,2,3 | 4]；仅对前三项下沉，得到 [3,2,1 | 4]。",
          "继续提取 3、2，后缀从右往左增长，最终 [1,2,3,4]。"
        ]
      },
      "checks": [
        {
          "question": "最大堆数组整体一定按降序吗？",
          "answer": "不一定。只保证父节点不小于孩子；不同分支之间无需有序。"
        },
        {
          "question": "为什么下沉时要传入剩余堆长度？",
          "answer": "后缀已经就位，如果让下沉重新访问后缀，就会破坏排序结果。"
        }
      ]
    }
  });
})(window.CSLab);
