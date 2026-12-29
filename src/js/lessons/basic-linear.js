(function (CSLab) {
  'use strict';
  Object.assign(CSLab.guidedLessons || (CSLab.guidedLessons = {}), {
    "array": {
      "study": {
        "analogy": "剧场排号对应下标，空座对应尚未用到的容量",
        "limit": "座位通常固定，动态数组会整排换到更大的地址空间",
        "mistakes": [
          "还有空位就不用搬？[1,3] 中插 2 仍要右移 3，须从尾向前搬",
          "容量 8 就能读下标 7？仅存三项时越界，应核对长度"
        ],
        "question": "长度为零能插到哪？",
        "reason": "只有下标 0，既是队首也是末端。",
        "modes": {
          "default": {
            "cost": "已有 n 项，余量足时尾插 O(1)，满时复制 n 项时间和临时空间 O(n)。倍增复制量 1+2+4+… 小于最终容量，连续追加均摊 O(1)。中插仍要保序搬移，最坏 O(n)",
            "start": "[12,27,45,63] 删下标 1",
            "turn": "45 左移填缺口，63 再左移",
            "result": "长度减为 3，得到 [12,45,63]",
            "meaning": "尾插写入",
            "trigger": "在末尾下标",
            "anchors": {
              "cpp.customCode": "        data_[size_++] = val;",
              "python.customCode": "        self._data[self._size] = val",
              "cpp.builtinCode": "    nums.push_back(40);               // 尾插 -> [10, 20, 30, 40]",
              "python.builtinCode": "nums.append(40)      # 尾插 -> [10, 20, 30, 40]"
            }
          }
        }
      },
      "concept": "顺序表用连续槽位保存逻辑次序。下标可直接定位；中间增删为了保持次序通常要搬移后面的元素。动态数组区分长度 size 与容量 capacity。",
      "implementations": [
        {
          "name": "固定容量顺序表（对照）",
          "cost": "按下标读 O(1)；保序中间增删 O(n)",
          "tradeoff": "有空位可直接尾插，满时拒绝或由调用者扩容。"
        },
        {
          "name": "动态数组（当前实验）",
          "cost": "尾插均摊 O(1)，单次扩容 O(n)；按下标读 O(1)",
          "tradeoff": "通常倍增并复制旧元素；中间插入即使不扩容也需要挪动后续元素。"
        }
      ],
      "exercise": {
        "title": "例题：插入一项待办",
        "prompt": "长度 3、容量 4，内容 [10, 20, 30]。在下标 1 插入 15，再追加 40。",
        "steps": [
          "先将 30 从下标 2 搬到 3、20 从 1 搬到 2，再把 15 写到 1。得到 [10, 15, 20, 30]，容量仍是 4。",
          "追加 40 时才需要扩大容量。若采用倍增，复制已有 4 项后再写 40，长度 5、容量 8。"
        ]
      },
      "checks": [
        {
          "question": "有空位时，中间插入必然 O(1) 吗？",
          "answer": "空位省掉扩容，但仍需搬移插入点后的元素。"
        },
        {
          "question": "均摊 O(1) 表示每次追加都一样快吗？",
          "answer": "不是。倍增留下许多空位，可以把一次昂贵的复制分摊到多次追加。"
        }
      ]
    },
    "singly-linked-list": {
      "study": {
        "analogy": "寻宝卡对应节点，卡上的下一站对应后继链接",
        "limit": "现实可凭记忆倒走，单向链接没有直接回头的入口",
        "mistakes": [
          "先断链再存后继？A 接 B 时可能丢掉 B，应先保存再改链",
          "删头也找前驱？单节点没有前驱，直接改头指针或引入哨兵"
        ],
        "question": "末节点再往后是什么？",
        "reason": "空链接，遍历在这里结束。",
        "modes": {
          "default": {
            "cost": "n 个节点查前驱最坏走 n 步 O(n)，已知前驱后改链 O(1)，迭代额外 O(1)，节点共 O(n)",
            "start": "10 指向 30",
            "turn": "令新节点 20 先指向 30",
            "result": "10 改指 20，顺序 10、20、30",
            "meaning": "头插保留旧链，Python 首例直接连节点",
            "trigger": "头插",
            "anchors": {
              "cpp.customCode": "        head_ = new ListNode(val, head_);",
              "python.customCode": "        self.head = ListNode(val, self.head)",
              "cpp.builtinCode": "    fl.push_front(10);                  // 头插 -> [10, 20, 30, 40]",
              "python.builtinCode": "head = Node(5, head)"
            }
          }
        }
      },
      "concept": "单链表用每个节点的 next 串起线性顺序，节点不必相邻。按下标访问要沿链走；已知前驱时，插入或删除只改少量链接。",
      "implementations": [
        {
          "name": "只维护头指针（基础版本）",
          "cost": "头插/删 O(1)，尾插 O(n)",
          "tradeoff": "尾插要从头走到最后一个节点；适合高频操作表头。"
        },
        {
          "name": "同时维护头尾指针（设计对照）",
          "cost": "尾插 O(1)，尾删仍 O(n)",
          "tradeoff": "tail 只找得到尾节点，找不到它的前驱；清空和删尾时须更新 tail。"
        }
      ],
      "exercise": {
        "title": "例题：删掉已取消的任务",
        "prompt": "任务链为 A → B → C。删 B；比较只知道 B 的名字与已经持有 A 的节点引用。",
        "steps": [
          "只知道名字时，从头查找 B 并记下前驱 A；这次查找是额外开销。",
          "拿到 A 后，让 A.next 指向 B.next，也就是 C。结果是 A → C，C 无需搬家。"
        ]
      },
      "checks": [
        {
          "question": "只持有 B 的引用，能保证 O(1) 删除它吗？",
          "answer": "一般不能。除了头节点的特例，还要修改前驱的 next；单链表无法从 B 回溯前驱。"
        },
        {
          "question": "tail 为什么能加速尾插而不能加速尾删？",
          "answer": "新节点可直接接在 tail 后；删尾却要知道倒数第二个节点是谁。"
        }
      ]
    },
    "doubly-linked-list": {
      "study": {
        "analogy": "车厢对应节点，前后挂钩对应两个方向的链接",
        "limit": "真实列车不能瞬间接合，已知节点的指针更新只涉及邻居",
        "mistakes": [
          "只接正向？A、B 间插 C 后反走仍跳过 C，须更新 B 的前驱",
          "哨兵也计长度？空表仍有两端哨兵，计数应只含数据节点"
        ],
        "question": "删掉唯一车厢后怎样连？",
        "reason": "头尾哨兵互指，中间不再有数据。",
        "modes": {
          "default": {
            "cost": "n 个节点存双向链接 O(n)，定位最坏 O(n)，已知节点插删改常数个指针，时间与额外空间 O(1)",
            "start": "10 与 30 互接",
            "turn": "中间放入 20，修好两侧链接",
            "result": "倒序为 30、20、10",
            "meaning": "把新节点放在表头",
            "trigger": "head",
            "anchors": {
              "cpp.customCode": "    DNode* left = list.pushFront(10);",
              "python.customCode": "    left = nodes.push_front(10)",
              "cpp.builtinCode": "    lst.push_front(5);              // [5, 10, 20, 30]",
              "python.builtinCode": "cache.move_to_end(\"a\", last=False)  # 新键先加入，再移到表头"
            },
            "actions": {
              "tail": {
                "meaning": "把新节点追加到表尾",
                "anchors": {
                  "cpp.customCode": "    DNode* right = list.pushBack(30);",
                  "python.customCode": "    right = nodes.push_back(30)",
                  "cpp.builtinCode": "    lst.push_back(40);              // [5, 10, 20, 30, 40]",
                  "python.builtinCode": "cache.setdefault(\"c\", 3)  # 新键直接追加在末尾"
                }
              },
              "find": {
                "meaning": "从表头按值定位",
                "anchors": {
                  "cpp.customCode": "    while (match->next && match->val != 20) match = match->next;",
                  "python.customCode": "    while match is not nodes.tail and match.val != 10:",
                  "cpp.builtinCode": "    auto it = std::find(lst.begin(), lst.end(), 20); // 先按值定位",
                  "python.builtinCode": "key = next(k for k, v in cache.items() if v == 4)"
                }
              },
              "remove": {
                "meaning": "摘除已定位的节点",
                "anchors": {
                  "cpp.customCode": "    list.removeNode(match);",
                  "python.customCode": "    nodes.remove_node(match)",
                  "cpp.builtinCode": "    lst.erase(it);                  // O(1) 原地摘除 20 -> [5, 10, 30, 40]",
                  "python.builtinCode": "cache.pop(key)"
                }
              },
              "forward": {
                "meaning": "从头到尾依次访问",
                "anchors": {
                  "cpp.customCode": "    for (auto p = left; p->next; p = p->next) forward = forward * 100 + p->val;",
                  "python.customCode": "        p = p.next",
                  "cpp.builtinCode": "    for (int value : lst) std::cout << value << \" \";",
                  "python.builtinCode": "forward = list(cache.values())"
                }
              },
              "backward": {
                "meaning": "从尾到头依次访问",
                "anchors": {
                  "cpp.customCode": "    for (auto p = right; p->prev; p = p->prev) backward = backward * 100 + p->val;",
                  "python.customCode": "        p = p.prev",
                  "cpp.builtinCode": "    for (auto rit = lst.rbegin(); rit != lst.rend(); ++rit) {",
                  "python.builtinCode": "backward = list(reversed(cache.values()))"
                }
              }
            }
          }
        }
      },
      "concept": "双链表给每个节点保存 prev 和 next，既能向前也能向后走。拿到待删节点的引用后就能找到两个邻居；按值找它仍可能扫描全表。",
      "implementations": [
        {
          "name": "空头尾边界（设计对照）",
          "cost": "已知节点删除 O(1)，按值查找 O(n)",
          "tradeoff": "两端用空引用表达；删除首尾节点需要维护 head 或 tail。"
        },
        {
          "name": "头尾哨兵（手写示例）",
          "cost": "已知节点删除 O(1)，按值查找 O(n)",
          "tradeoff": "两个额外的非业务节点统一边界；不能把哨兵作为普通数据删除。"
        }
      ],
      "exercise": {
        "title": "例题：从候播列表移除当前听的歌",
        "prompt": "A ↔ B ↔ C，已持有 B 的节点引用。把 B 摘掉，并确认从两个方向都能遍历。",
        "steps": [
          "获取 B 的前驱 A 与后继 C，把 A.next 改成 C。",
          "把 C.prev 改成 A。给首尾加上哨兵时，删除第一个或最后一个业务节点也可用同一对赋值。"
        ]
      },
      "checks": [
        {
          "question": "只改 A.next 后，从 C 往回会怎样？",
          "answer": "C.prev 还指向 B。只检查正向遍历会漏掉这个错误。"
        },
        {
          "question": "只给歌曲名，删除还是 O(1) 吗？",
          "answer": "改链是 O(1)，找节点通常是 O(n)；如果另有索引，也要考虑索引的成本。"
        }
      ]
    },
    "stack": {
      "study": {
        "analogy": "叠放的托盘对应元素，最上面的一只对应栈顶",
        "limit": "现实能从中间抽盘，栈操作只允许从顶端取走",
        "mistakes": [
          "读顶等于弹出？压 7 后读两次仍为 7，只观察不减长度",
          "按进入顺序取？依次压 2、5 后先出 5，应逆序还原"
        ],
        "question": "空栈能读顶吗？",
        "reason": "不能，没有有效元素，须先判空。",
        "modes": {
          "array": {
            "cost": "n 项连续存放 O(n)，末端压栈均摊 O(1)，扩容一次 O(n) 时间和临时空间，读顶 O(1)",
            "start": "空栈压 2、5",
            "turn": "顶下标从 0 到 1",
            "result": "弹出 5 后仅余 2",
            "meaning": "追加栈顶",
            "trigger": "入栈",
            "anchors": {
              "cpp.customCode": "        data_.push_back(val);",
              "python.customCode": "        self._items.append(val)",
              "cpp.builtinCode": "            st.push(ch);",
              "python.builtinCode": "            stack.append(ch)"
            }
          },
          "linked": {
            "cost": "n 个节点另有 n 个链接，存储 O(n)，顶端换指针 O(1)，单次额外 O(1)，不计分配器耗时",
            "start": "空链压 2 后压 5",
            "turn": "新顶 5 指向旧顶 2",
            "result": "弹出后顶指向 2",
            "meaning": "链接新顶，标准用法隐藏存储",
            "trigger": "入栈",
            "anchors": {
              "cpp.customCode": "        top_ = new Node{value, top_};",
              "python.customCode": "        self._top = Node(value, self._top)",
              "cpp.builtinCode": "            st.push(ch);",
              "python.builtinCode": "            stack.append(ch)"
            }
          }
        }
      },
      "concept": "栈是受限的线性逻辑结构，只在同一端压入、弹出或查看，遵循后进先出。数组尾端和链表头部都能充当栈顶。",
      "implementations": [
        {
          "name": "数组尾端作栈顶",
          "cost": "固定容量成功压入 O(1)；动态扩容时压入均摊 O(1)、单次 O(n)",
          "tradeoff": "尾部操作不需要移位；固定容量版本到上限须明确处理。"
        },
        {
          "name": "链表头部作栈顶（可切换实验）",
          "cost": "压入、弹出、查看都是 O(1) 链接操作",
          "tradeoff": "不搬移旧元素，每个节点多记一个链接；分配耗时另计。"
        }
      ],
      "exercise": {
        "title": "例题：括号 ([)] 为什么配不上",
        "prompt": "遇到左括号入栈，遇到右括号先检查栈顶类型。",
        "steps": [
          "读到 ( 与 [ 后，栈顶是 [，下一次匹配它的应该是 ]。",
          "第三个字符却是 )，因此立即判错。栈保证先处理最内层尚未闭合的括号。"
        ]
      },
      "checks": [
        {
          "question": "读到右括号而栈为空，为什么立即判错？",
          "answer": "它前面没有可以匹配的左括号；后面的左括号不能倒过来匹配。"
        },
        {
          "question": "读完整串后栈非空，还能通过吗？",
          "answer": "不能。剩在栈里的左括号都尚未闭合。"
        }
      ]
    },
    "deque": {
      "study": {
        "analogy": "两头开门的车厢对应双端队列，门边乘客对应逻辑首尾",
        "limit": "两扇门不会真的绕回，环形数组的首尾却可能跨过槽 0",
        "mistakes": [
          "尾标就是末元素？三槽从空尾压 8 后尾标为 1，末项在 0，应先回退再读",
          "负数直接取余？C++ 中 −1 对 3 余 −1，回退到零时应改取末槽"
        ],
        "question": "满时能从另一头硬塞吗？",
        "reason": "不能，两端共享同一容量，须先弹出一项。",
        "modes": {
          "default": {
            "cost": "k 个物理槽用计数区分空满，可存 k 项，空间 O(k)。头插先退、尾插后进，头删后进、尾删先退，双语每次时间和额外空间 O(1)。C++ 下标零分支回到 k−1，Python 要求 k 正再取模",
            "start": "三槽从头尾 0 开始，尾入 8、头入 5",
            "turn": "头退到 2，物理槽 [8,空,5]，从头读 5、8",
            "result": "尾删取 8，再头删取 5，计数归零",
            "meaning": "尾插后推进，库接口隐藏槽位",
            "trigger": "pushBack(",
            "anchors": {
              "cpp.customCode": "        tail_ = (tail_ + 1) % cap_;",
              "python.customCode": "        self.rear = (self.rear + 1) % self.cap",
              "cpp.builtinCode": "        dq.push_back(i);",
              "python.builtinCode": "dq.append(40)       # 右端入 -> [10, 20, 30, 40]"
            }
          }
        }
      },
      "concept": "双端队列是线性逻辑结构，两端都支持增删或查看。从同一端进出可当栈，从一端进另一端出可当 FIFO 队列。它本身不承诺按下标随机访问。",
      "implementations": [
        {
          "name": "固定容量循环数组（当前实验）",
          "cost": "两端增删 O(1)",
          "tradeoff": "头插先回退写入，尾插先写入再前进；容量用尽时需要明确策略。"
        },
        {
          "name": "维护头尾的双链表（设计对照）",
          "cost": "两端增删 O(1) 链接操作",
          "tradeoff": "可按需增加节点；要维护 prev、next，访问中间节点通常需要逐个走。"
        },
        {
          "name": "库实现对照：块指针表与双向块链",
          "cost": "两端增删 O(1)；C++ std::deque 按下标访问 O(1)，Python deque 中间最坏 O(n)",
          "tradeoff": "以 libstdc++ 为例，可以用块号直接查指针表。CPython 需要从较近的一端沿链接逐块走。两者的块内存储都连续，但定位方式不同。"
        }
      ],
      "exercise": {
        "title": "例题：左边补录，右边撤销",
        "prompt": "容量 4，front 和 rear 从 0 开始。依次尾插 A、头插 B、尾插 C、尾删、头删。",
        "steps": [
          "A 写下标 0；头插时绕回下标 3 写 B；C 写下标 1。槽位是 [A, C, 空, B]，逻辑顺序是 [B, A, C]。",
          "尾删先将 rear 从 2 退到 1，再取 C；头删取下标 3 的 B，再让 front 回到 0。最后只剩 A。"
        ]
      },
      "checks": [
        {
          "question": "尾删为什么要先退 rear？",
          "answer": "rear 指向下次尾插的位置，最后一项在前一槽。"
        },
        {
          "question": "满载时头插能自动覆盖吗？",
          "answer": "本实验满了会拒绝，并保留已有元素；覆盖旧元素是另一种需要明确指定的业务规则。"
        },
        {
          "question": "两者都分块，为什么访问中间元素的代价不同？",
          "answer": "块内都可以用下标直接访问，差别在怎么找目标块。块指针表可以直接查到；双向块链要沿链接走过去。双端队列规定两端怎么操作，随机访问的代价取决于存储实现。"
        }
      ]
    }
  });
})(window.CSLab);
