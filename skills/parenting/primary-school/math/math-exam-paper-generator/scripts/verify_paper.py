#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""全卷答案精确校验脚本。

读取一份 JSON 题目答案清单，用 fractions.Fraction 做无误差精确计算，
逐条比对命题时写下的 expected，输出 PASS / FAIL / WARN 并汇总。

用法:
    python3 scripts/verify_paper.py <items.json>
    python3 scripts/verify_paper.py --demo
    python3 scripts/verify_paper.py <items.json> --strict-warn   # 把 WARN 也算失败

支持的校验类型 (item.type):
    expr        四则混合表达式，与 expected 精确比较
    round       表达式结果按 digits 位四舍五入 (Decimal ROUND_HALF_UP，位数不足补 0)
    repeating   判断有限小数 / 循环小数，输出 7.(27) 形式
    floor_div   最多 / 去尾：total ÷ unit 向下取整，并报告是否恰为整数
    ceil_div    至少 / 进一：total ÷ unit 向上取整，并报告是否恰为整数
    compare     两个表达式的 > < = 关系
    unit        单位换算 (kg/g、h/min、km/m、L/mL、元/角/分)

退出码: 0 全部通过 / 1 存在失败 / 2 参数或文件错误
"""

import argparse
import json
import sys
from decimal import Decimal, ROUND_HALF_UP, localcontext
from fractions import Fraction

# --------------------------------------------------------------------------
# 表达式解析：递归下降，全程 Fraction，无浮点误差
# --------------------------------------------------------------------------

_OP_ALIAS = {'×': '*', '·': '*', '÷': '/', '−': '-', '–': '-', '（': '(', '）': ')'}


class ExprError(ValueError):
    """表达式非法或无法计算。"""


def _tokenize(text):
    tokens = []
    i = 0
    s = ''.join(_OP_ALIAS.get(ch, ch) for ch in str(text))
    while i < len(s):
        ch = s[i]
        if ch.isspace() or ch == ',':
            i += 1
            continue
        if ch.isdigit() or (ch == '.' and i + 1 < len(s) and s[i + 1].isdigit()):
            j = i
            dot = 0
            while j < len(s) and (s[j].isdigit() or s[j] == '.'):
                if s[j] == '.':
                    dot += 1
                    if dot > 1:
                        raise ExprError('数字中出现多个小数点: %s' % s[i:j + 1])
                j += 1
            tokens.append(('num', Fraction(Decimal(s[i:j]))))
            i = j
            continue
        if ch in '+-*/()':
            tokens.append((ch, ch))
            i += 1
            continue
        raise ExprError('无法识别的字符 %r，表达式: %s' % (ch, s))
    if not tokens:
        raise ExprError('表达式为空')
    return tokens


class _Parser:
    def __init__(self, tokens):
        self.tokens = tokens
        self.pos = 0

    def peek(self):
        return self.tokens[self.pos][0] if self.pos < len(self.tokens) else None

    def next(self):
        tok = self.tokens[self.pos]
        self.pos += 1
        return tok

    def parse(self):
        value = self.expr()
        if self.pos != len(self.tokens):
            raise ExprError('表达式尾部有多余内容')
        return value

    def expr(self):
        value = self.term()
        while self.peek() in ('+', '-'):
            op = self.next()[0]
            rhs = self.term()
            value = value + rhs if op == '+' else value - rhs
        return value

    def term(self):
        value = self.factor()
        while self.peek() in ('*', '/'):
            op = self.next()[0]
            rhs = self.factor()
            if op == '*':
                value = value * rhs
            else:
                if rhs == 0:
                    raise ExprError('除数为 0')
                value = value / rhs
        return value

    def factor(self):
        tok = self.peek()
        if tok == '+':
            self.next()
            return self.factor()
        if tok == '-':
            self.next()
            return -self.factor()
        return self.primary()

    def primary(self):
        if self.peek() is None:
            raise ExprError('表达式意外结束')
        kind, value = self.next()
        if kind == 'num':
            return value
        if kind == '(':
            inner = self.expr()
            if self.peek() != ')':
                raise ExprError('括号不匹配')
            self.next()
            return inner
        raise ExprError('意外的符号 %r' % value)


def evaluate(text):
    """把表达式字符串精确求值为 Fraction。"""
    return _Parser(_tokenize(text)).parse()


def to_fraction(value, field='expected'):
    """把 JSON 里的数字 / 字符串 / 表达式转成 Fraction。"""
    if isinstance(value, Fraction):
        return value
    if isinstance(value, bool):
        raise ExprError('%s 不能是布尔值' % field)
    if isinstance(value, int):
        return Fraction(value)
    if isinstance(value, float):
        return Fraction(Decimal(repr(value)))
    if isinstance(value, str):
        return evaluate(value)
    raise ExprError('%s 无法解析: %r' % (field, value))


# --------------------------------------------------------------------------
# 数值格式化
# --------------------------------------------------------------------------

def fmt(value, max_digits=12):
    """把 Fraction 显示成人看得懂的形式：整数 / 有限小数 / 循环小数 / 截断近似值。"""
    text, kind = decimal_expansion(value, max_digits=max_digits)
    if kind == 'overflow':
        return '%s(=%d/%d，循环节过长)' % (text, value.numerator, value.denominator)
    return text


def decimal_expansion(value, max_digits=200):
    """返回 (字符串, kind)。kind ∈ terminating / repeating / overflow。

    循环小数写成 7.(27)；有限小数直接写成 3.25。
    """
    sign = '-' if value < 0 else ''
    value = abs(value)
    num, den = value.numerator, value.denominator
    int_part, rem = divmod(num, den)
    if rem == 0:
        return '%s%d' % (sign, int_part), 'terminating'
    digits = []
    seen = {}
    while rem != 0:
        if rem in seen:
            start = seen[rem]
            head = ''.join(str(d) for d in digits[:start])
            cycle = ''.join(str(d) for d in digits[start:])
            return '%s%d.%s(%s)' % (sign, int_part, head, cycle), 'repeating'
        if len(digits) >= max_digits:
            return '%s%d.%s…' % (sign, int_part, ''.join(str(d) for d in digits)), 'overflow'
        seen[rem] = len(digits)
        rem *= 10
        digits.append(rem // den)
        rem %= den
    return '%s%d.%s' % (sign, int_part, ''.join(str(d) for d in digits)), 'terminating'


def round_half_up(value, digits):
    """Decimal ROUND_HALF_UP，返回定长小数字符串（位数不足补 0，如 3.00）。"""
    if digits < 0:
        raise ExprError('digits 不能为负数')
    with localcontext() as ctx:
        ctx.prec = max(50, digits + 40)
        dec = Decimal(value.numerator) / Decimal(value.denominator)
        quant = Decimal(1).scaleb(-digits)
        return str(dec.quantize(quant, rounding=ROUND_HALF_UP))


# --------------------------------------------------------------------------
# 单位换算
# --------------------------------------------------------------------------

UNIT_TABLE = {
    '质量': {'t': Fraction(1000000), '吨': Fraction(1000000), 'kg': Fraction(1000),
             '千克': Fraction(1000), '公斤': Fraction(1000), 'g': Fraction(1),
             '克': Fraction(1), 'mg': Fraction(1, 1000), '毫克': Fraction(1, 1000)},
    '时间': {'h': Fraction(60), '小时': Fraction(60), 'min': Fraction(1),
             '分钟': Fraction(1), 's': Fraction(1, 60), '秒': Fraction(1, 60)},
    '长度': {'km': Fraction(1000), '千米': Fraction(1000), '公里': Fraction(1000),
             'm': Fraction(1), '米': Fraction(1), 'dm': Fraction(1, 10),
             '分米': Fraction(1, 10), 'cm': Fraction(1, 100), '厘米': Fraction(1, 100),
             'mm': Fraction(1, 1000), '毫米': Fraction(1, 1000)},
    '容积': {'L': Fraction(1000), '升': Fraction(1000), 'mL': Fraction(1),
             'ml': Fraction(1), '毫升': Fraction(1)},
    '人民币': {'元': Fraction(100), '角': Fraction(10), '分': Fraction(1)},
}


def find_unit(name):
    for dim, table in UNIT_TABLE.items():
        if name in table:
            return dim, table[name]
    raise ExprError('不认识的单位 %r（支持 kg/g、h/min、km/m、L/mL、元/角/分 等）' % name)


def convert_unit(value, src, dst):
    dim_a, factor_a = find_unit(src)
    dim_b, factor_b = find_unit(dst)
    if dim_a != dim_b:
        raise ExprError('单位 %s 与 %s 不属于同一类量（%s vs %s）' % (src, dst, dim_a, dim_b))
    return value * factor_a / factor_b


# --------------------------------------------------------------------------
# 各类型校验
# --------------------------------------------------------------------------

class Result:
    def __init__(self, status, actual, detail=''):
        self.status = status          # PASS / FAIL / WARN
        self.actual = actual
        self.detail = detail


def _need(item, key):
    if key not in item or item[key] is None:
        raise ExprError('缺少必填字段 %r' % key)
    return item[key]


def check_expr(item):
    value = evaluate(_need(item, 'expr'))
    expected = to_fraction(_need(item, 'expected'))
    ok = value == expected
    return Result('PASS' if ok else 'FAIL', fmt(value),
                  '' if ok else '算得 %s，卷面写的是 %s' % (fmt(value), fmt(expected)))


def check_round(item):
    value = evaluate(_need(item, 'expr'))
    digits = int(_need(item, 'digits'))
    actual = round_half_up(value, digits)
    raw = _need(item, 'expected')
    expected_text = raw.strip() if isinstance(raw, str) else round_half_up(to_fraction(raw), digits)
    if actual == expected_text:
        return Result('PASS', actual)
    if to_fraction(actual) == to_fraction(expected_text):
        return Result('FAIL', actual,
                      '数值相同但写法不合规：保留 %d 位应写成 %s（位数不足要补 0），卷面写的是 %s'
                      % (digits, actual, expected_text))
    return Result('FAIL', actual,
                  '保留 %d 位应为 %s，卷面写的是 %s（精确值 %s）'
                  % (digits, actual, expected_text, fmt(value)))


def check_repeating(item):
    value = evaluate(_need(item, 'expr'))
    text, kind = decimal_expansion(value)
    expected = str(_need(item, 'expected')).strip()
    if kind == 'overflow':
        return Result('FAIL', text, '循环节过长（>200 位），不适合小学命题')
    ok = text == expected
    detail = '' if ok else '实际是%s %s，卷面写的是 %s' % (
        '循环小数' if kind == 'repeating' else '有限小数', text, expected)
    res = Result('PASS' if ok else 'FAIL', text, detail)
    if ok and kind == 'terminating' and item.get('expect_kind') == 'repeating':
        return Result('WARN', text, '题目要求循环小数，但结果是有限小数')
    return res


def _int_div(item, mode):
    total = to_fraction(_need(item, 'total'), 'total')
    unit = to_fraction(_need(item, 'unit'), 'unit')
    if unit == 0:
        raise ExprError('unit 不能为 0')
    quotient = total / unit
    exact = quotient.denominator == 1
    value = quotient.numerator // quotient.denominator
    if mode == 'ceil' and not exact:
        value += 1
    expected = to_fraction(_need(item, 'expected'))
    label = '最多（去尾）' if mode == 'floor' else '至少（进一）'
    if expected != value:
        return Result('FAIL', value,
                      '%s 应为 %d（%s ÷ %s = %s），卷面写的是 %s'
                      % (label, value, fmt(total), fmt(unit), fmt(quotient), fmt(expected)))
    if exact:
        return Result('WARN', value,
                      '%s ÷ %s = %s 恰为整数，去尾/进一与直接相除无区别，'
                      '不满足「结果必须非整数」的命题要求，请改数值'
                      % (fmt(total), fmt(unit), fmt(quotient)))
    return Result('PASS', value, '精确商 %s → %s %d' % (fmt(quotient), label, value))


def check_floor_div(item):
    return _int_div(item, 'floor')


def check_ceil_div(item):
    return _int_div(item, 'ceil')


def check_compare(item):
    left = evaluate(_need(item, 'left'))
    right = evaluate(_need(item, 'right'))
    actual = '>' if left > right else ('<' if left < right else '=')
    expected = str(_need(item, 'expected')).strip().replace('＞', '>').replace('＜', '<').replace('＝', '=')
    ok = actual == expected
    return Result('PASS' if ok else 'FAIL', actual,
                  '左 %s，右 %s' % (fmt(left), fmt(right)) if ok else
                  '左 %s %s 右 %s，卷面写的是 %s' % (fmt(left), actual, fmt(right), expected))


def check_unit(item):
    value = to_fraction(item.get('value', item.get('expr')), 'value')
    src, dst = str(_need(item, 'from')), str(_need(item, 'to'))
    actual = convert_unit(value, src, dst)
    expected = to_fraction(_need(item, 'expected'))
    ok = actual == expected
    return Result('PASS' if ok else 'FAIL', '%s %s' % (fmt(actual), dst),
                  '' if ok else '%s %s = %s %s，卷面写的是 %s %s'
                  % (fmt(value), src, fmt(actual), dst, fmt(expected), dst))


CHECKERS = {
    'expr': check_expr,
    'round': check_round,
    'repeating': check_repeating,
    'floor_div': check_floor_div,
    'ceil_div': check_ceil_div,
    'compare': check_compare,
    'unit': check_unit,
}


# --------------------------------------------------------------------------
# 驱动
# --------------------------------------------------------------------------

def describe(item):
    if 'expr' in item and item.get('type') != 'unit':
        return str(item['expr'])
    if item.get('type') == 'compare':
        return '%s ? %s' % (item.get('left'), item.get('right'))
    if item.get('type') in ('floor_div', 'ceil_div'):
        return '%s ÷ %s' % (item.get('total'), item.get('unit'))
    if item.get('type') == 'unit':
        return '%s %s → %s' % (item.get('value', item.get('expr')), item.get('from'), item.get('to'))
    return ''


def run(items, strict_warn=False):
    counts = {'PASS': 0, 'FAIL': 0, 'WARN': 0}
    failures = []
    warnings = []
    width = max([len(str(it.get('id', '?'))) for it in items] + [4])
    for index, item in enumerate(items, 1):
        item_id = str(item.get('id', '#%d' % index))
        kind = item.get('type', 'expr')
        try:
            checker = CHECKERS.get(kind)
            if checker is None:
                raise ExprError('未知的校验类型 %r，可用: %s' % (kind, '/'.join(sorted(CHECKERS))))
            result = checker(item)
        except (ExprError, ValueError, TypeError, KeyError, ZeroDivisionError) as exc:
            result = Result('FAIL', '—', '题目数据有误: %s' % exc)
        counts[result.status] += 1
        icon = {'PASS': '✅ PASS', 'FAIL': '❌ FAIL', 'WARN': '⚠️  WARN'}[result.status]
        line = '%s  %-*s  %-10s %-28s => %s' % (
            icon, width, item_id, kind, describe(item), result.actual)
        print(line)
        if result.detail:
            print('        ↳ %s' % result.detail)
        if item.get('note'):
            print('        · %s' % item['note'])
        if result.status == 'FAIL':
            failures.append((item_id, result.detail or '与 expected 不符'))
        elif result.status == 'WARN':
            warnings.append((item_id, result.detail))

    print('-' * 72)
    print('共 %d 题：通过 %d，失败 %d，警告 %d'
          % (len(items), counts['PASS'], counts['FAIL'], counts['WARN']))
    if failures:
        print('失败清单（必须改题后重跑，直到全绿）:')
        for item_id, detail in failures:
            print('  - %s: %s' % (item_id, detail))
    if warnings:
        print('警告清单（命题质量问题，建议换数值）:')
        for item_id, detail in warnings:
            print('  - %s: %s' % (item_id, detail))
    if counts['FAIL']:
        return 1
    if strict_warn and counts['WARN']:
        return 1
    return 0


DEMO_ITEMS = [
    {"id": "口算-1", "type": "expr", "expr": "12.6/0.9", "expected": 14,
     "note": "被除数与除数同时扩大 10 倍：126÷9"},
    {"id": "口算-2", "type": "expr", "expr": "0.56/10", "expected": 0.056,
     "note": "专测小数点向左移动方向"},
    {"id": "脱式-3", "type": "expr", "expr": "(7.2+2.8)/0.25", "expected": 40},
    {"id": "脱式-4", "type": "expr", "expr": "9.6/0.8-3.5*2", "expected": 5,
     "note": "先乘除后加减，错误顺序会得到看似合理的结果"},
    {"id": "竖式-5", "type": "round", "expr": "7.6/1.1", "digits": 2, "expected": "6.91"},
    {"id": "填空-6", "type": "round", "expr": "2.995", "digits": 2, "expected": "3.00",
     "note": "位数不足要补 0，写 3 判错"},
    {"id": "竖式-7", "type": "repeating", "expr": "8/1.1", "expected": "7.(27)"},
    {"id": "解决问题-8", "type": "floor_div", "total": 21.5, "unit": 3.6, "expected": 5,
     "note": "最多能买几个：去尾法"},
    {"id": "解决问题-9", "type": "ceil_div", "total": 7.6, "unit": 0.9, "expected": 9,
     "note": "至少需要几个：进一法"},
    {"id": "反例-10", "type": "floor_div", "total": 12.6, "unit": 0.9, "expected": 14,
     "note": "故意示范：恰好整除时脚本会报 WARN，提示换数值"},
    {"id": "选择-11", "type": "compare", "left": "3.6*0.98", "right": "3.6/0.98", "expected": "<"},
    {"id": "选择-12", "type": "compare", "left": "5.4/0.6", "right": "5.4*10/6", "expected": "="},
    {"id": "填空-13", "type": "unit", "value": 2.5, "from": "kg", "to": "g", "expected": 2500},
    {"id": "填空-14", "type": "unit", "value": 0.45, "from": "h", "to": "min", "expected": 27},
    {"id": "填空-15", "type": "unit", "value": 3.6, "from": "元", "to": "角", "expected": 36},
]


def load_items(path):
    with open(path, 'r', encoding='utf-8') as handle:
        data = json.load(handle)
    if isinstance(data, dict):
        items = data.get('items')
        if items is None and isinstance(data.get('examples'), list) and data['examples']:
            # 允许直接跑 assets/items-schema.json 里的示例，方便自测
            items = data['examples'][0].get('items')
            print('（未找到 items 字段，改用 examples[0].items 中的示例）')
    else:
        items = data
    if not isinstance(items, list) or not items:
        raise ValueError('JSON 必须是题目数组，或含非空 items 数组的对象')
    return items


def main(argv=None):
    parser = argparse.ArgumentParser(description='全卷答案精确校验')
    parser.add_argument('items', nargs='?', help='题目答案清单 JSON 路径')
    parser.add_argument('--demo', action='store_true', help='运行内置样例')
    parser.add_argument('--strict-warn', action='store_true', help='把 WARN 也算作失败')
    args = parser.parse_args(argv)

    if args.demo:
        print('=== 内置样例（含一条故意触发 WARN 的整除反例）===')
        return run(DEMO_ITEMS, strict_warn=args.strict_warn)
    if not args.items:
        parser.print_help()
        return 2
    try:
        items = load_items(args.items)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print('❌ 无法读取题目清单: %s' % exc)
        return 2
    print('=== 校验 %s（%d 题）===' % (args.items, len(items)))
    return run(items, strict_warn=args.strict_warn)


if __name__ == '__main__':
    sys.exit(main())
