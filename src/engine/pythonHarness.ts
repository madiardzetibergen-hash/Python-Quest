/**
 * Python code executed inside Pyodide Web Worker.
 * Performs:
 * 1. Beginner-safe AST sandbox inspection (forbids imports, attributes, dunders, exec/eval/open/etc.).
 * 2. Exact requiredAST validation matching src/data/practice.json rules.
 * 3. Isolated execution for interactive user runs and automated test suite checks.
 * 4. Kid-friendly Russian error classification with accurate line numbers.
 */
export const PYTHON_HARNESS_CODE = String.raw`
import ast
import json
import traceback

MAX_CODE_LENGTH = 8000
MAX_AST_DEPTH = 40
MAX_OUTPUT_CHARS = 16000
MAX_LOOP_STEPS_HINT = 100000

FORBIDDEN_NAMES = {
    '__import__', 'eval', 'exec', 'compile', 'open', 'getattr', 'setattr',
    'delattr', 'globals', 'locals', 'vars', 'dir', 'breakpoint', 'type',
    'object', 'memoryview', 'classmethod', 'staticmethod', 'property',
    'super', 'help', 'license', 'credits', 'copyright', 'exit', 'quit',
}

ALLOWED_AST_NODES = (
    ast.Module,
    ast.Expr,
    ast.Assign,
    ast.AugAssign,
    ast.AnnAssign,
    ast.If,
    ast.While,
    ast.For,
    ast.Break,
    ast.Continue,
    ast.Pass,
    ast.Name,
    ast.Load,
    ast.Store,
    ast.Del,
    ast.Constant,
    ast.JoinedStr,
    ast.FormattedValue,
    ast.BinOp,
    ast.UnaryOp,
    ast.BoolOp,
    ast.Compare,
    ast.IfExp,
    ast.Call,
    ast.keyword,
    ast.Tuple,
    ast.List,
    # Operators
    ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod, ast.Pow,
    ast.UAdd, ast.USub, ast.Not,
    ast.And, ast.Or,
    ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn,
)


class _NeedInput(Exception):
    def __init__(self, prompt):
        super().__init__(prompt)
        self.prompt = prompt


class _OutputLimitError(Exception):
    pass


class _SandboxError(Exception):
    pass


def _get_ast_depth(node, depth=0):
    max_d = depth
    for child in ast.iter_child_nodes(node):
        d = _get_ast_depth(child, depth + 1)
        if d > max_d:
            max_d = d
    return max_d


def _check_sandbox(code):
    if len(code) > MAX_CODE_LENGTH:
        return None, 'Код слишком длинный (максимум 8000 символов). Упрости решение.'

    try:
        tree = ast.parse(code, filename='<код>', mode='exec')
    except IndentationError as exc:
        return None, {
            'errorType': 'IndentationError',
            'friendlyError': 'Проверь отступы (обычно 4 пробела после двоеточия).',
            'traceback': f'Строка {exc.lineno or 1}: IndentationError: {exc.msg}',
            'lineNumber': exc.lineno or 1,
        }
    except SyntaxError as exc:
        return None, {
            'errorType': 'SyntaxError',
            'friendlyError': 'Проверь двоеточие, скобки и кавычки.',
            'traceback': f'Строка {exc.lineno or 1}: SyntaxError: {exc.msg}',
            'lineNumber': exc.lineno or 1,
        }

    if _get_ast_depth(tree) > MAX_AST_DEPTH:
        return None, {
            'errorType': 'SandboxError',
            'friendlyError': 'Слишком глубокая вложенность кода. Упрости выражение.',
            'traceback': 'Превышена допустимая глубина выражений.',
            'lineNumber': 1,
        }

    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            return None, {
                'errorType': 'SandboxError',
                'friendlyError': 'Команда import отключена в учебном экзамене. Используй только базовые команды Python.',
                'traceback': f'Строка {getattr(node, "lineno", 1)}: запрещено использовать import.',
                'lineNumber': getattr(node, 'lineno', 1),
            }
        if isinstance(node, ast.Attribute):
            return None, {
                'errorType': 'SandboxError',
                'friendlyError': 'Методы через точку (атрибуты) не используются в этом экзамене — используй input(), int(), print() и условия.',
                'traceback': f'Строка {getattr(node, "lineno", 1)}: запрещён доступ к атрибуту .{node.attr}',
                'lineNumber': getattr(node, 'lineno', 1),
            }
        if isinstance(node, ast.Name):
            if node.id.startswith('__') or node.id.endswith('__') or node.id in FORBIDDEN_NAMES:
                return None, {
                    'errorType': 'SandboxError',
                    'friendlyError': f'Имя «{node.id}» нельзя использовать в экзамене.',
                    'traceback': f'Строка {getattr(node, "lineno", 1)}: запрещённый идентификатор {node.id}',
                    'lineNumber': getattr(node, 'lineno', 1),
                }
        if not isinstance(node, ALLOWED_AST_NODES):
            return None, {
                'errorType': 'SandboxError',
                'friendlyError': 'Эта конструкция выходит за рамки экзамена. Используй переменные, input(), int(), print() и if/elif/else.',
                'traceback': f'Строка {getattr(node, "lineno", 1)}: неподдерживаемая конструкция {type(node).__name__}',
                'lineNumber': getattr(node, 'lineno', 1),
            }

    return tree, None


def _count_calls(tree, func_name):
    count = 0
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == func_name:
            count += 1
    return count


def _has_elif_chain(tree, min_elifs):
    for node in ast.walk(tree):
        if isinstance(node, ast.If):
            elifs = 0
            cur = node
            while len(cur.orelse) == 1 and isinstance(cur.orelse[0], ast.If):
                elifs += 1
                cur = cur.orelse[0]
            if elifs >= min_elifs:
                return True
    return False


def _has_final_else(tree):
    for node in ast.walk(tree):
        if isinstance(node, ast.If):
            cur = node
            while len(cur.orelse) == 1 and isinstance(cur.orelse[0], ast.If):
                cur = cur.orelse[0]
            if len(cur.orelse) > 0:
                return True
    return False


def _has_if_with_nonempty_else(tree):
    for node in ast.walk(tree):
        if isinstance(node, ast.If) and len(node.orelse) > 0:
            return True
    return False


def _has_nested_if_in_outer_body_with_else(tree):
    for outer in ast.walk(tree):
        if isinstance(outer, ast.If) and len(outer.orelse) > 0:
            # Look inside outer.body (not orelse) for another If with nonempty else
            for stmt in outer.body:
                for inner in ast.walk(stmt):
                    if isinstance(inner, ast.If) and len(inner.orelse) > 0:
                        return True
    return False


def _check_required_ast(tree, rules):
    missing_rules = []
    friendly_messages = []

    for rule in rules:
        ok = True
        msg = ''

        if rule == 'Assign':
            ok = any(isinstance(n, (ast.Assign, ast.AugAssign, ast.AnnAssign)) for n in ast.walk(tree))
            msg = 'Сохрани данные в переменную с помощью знака «=».'
        elif rule == 'input':
            ok = _count_calls(tree, 'input') >= 1
            msg = 'Используй функцию input(), чтобы прочитать ввод.'
        elif rule.startswith('input count >= '):
            need = int(rule.split('>=')[1].strip())
            ok = _count_calls(tree, 'input') >= need
            msg = f'Нужно вызвать input() не меньше {need} раз(а).'
        elif rule == 'int':
            ok = _count_calls(tree, 'int') >= 1
            msg = 'Преобразуй ввод в число с помощью int().'
        elif rule.startswith('int count >= '):
            need = int(rule.split('>=')[1].strip())
            ok = _count_calls(tree, 'int') >= need
            msg = f'Нужно использовать int() не меньше {need} раз(а) для чисел.'
        elif rule == 'print':
            ok = _count_calls(tree, 'print') >= 1
            msg = 'Выведи результат на экран с помощью print().'
        elif rule == 'BinOp Add':
            ok = any(
                (isinstance(n, ast.BinOp) and isinstance(n.op, ast.Add))
                or (isinstance(n, ast.AugAssign) and isinstance(n.op, ast.Add))
                for n in ast.walk(tree)
            )
            msg = 'Используй сложение «+» (например, age + 1).'
        elif rule == 'If':
            ok = any(isinstance(n, ast.If) for n in ast.walk(tree))
            msg = 'Добавь условную конструкцию if.'
        elif rule == 'If with nonempty else' or rule == 'outer If with nonempty else':
            ok = _has_if_with_nonempty_else(tree)
            msg = 'Добавь условие if с непустой веткой else.'
        elif rule.startswith('elif chain >= '):
            need = int(rule.split('>=')[1].strip())
            ok = _has_elif_chain(tree, need)
            msg = f'Используй цепочку if / elif (минимум {need} ветки elif).'
        elif rule == 'else':
            ok = _has_final_else(tree)
            msg = 'Заверши условие веткой else: для остальных случаев.'
        elif rule == 'nested If inside outer body with nonempty else':
            ok = _has_nested_if_in_outer_body_with_else(tree)
            msg = 'Напиши вложенное условие if ... else внутри первого if (с отступом).'

        if not ok:
            missing_rules.append(rule)
            friendly_messages.append(msg)

    return {
        'passed': len(missing_rules) == 0,
        'missingRules': missing_rules,
        'friendlyMessages': friendly_messages,
    }


def _friendly_runtime_error(exc, tb_frames):
    lineno = 1
    for frame in reversed(tb_frames):
        if frame.filename == '<код>':
            lineno = frame.lineno
            break

    exc_type = type(exc).__name__
    msg = str(exc)

    if isinstance(exc, SyntaxError):
        friendly = 'Проверь двоеточие, скобки и кавычки.'
    elif isinstance(exc, IndentationError):
        friendly = 'Проверь отступы в коде.'
    elif isinstance(exc, NameError):
        friendly = 'Ты используешь имя, которое ещё не создал. Проверь написание переменной или команды.'
    elif isinstance(exc, ValueError):
        friendly = 'Проверь, что ввод можно превратить в число с помощью int().'
    elif isinstance(exc, TypeError):
        friendly = 'Нельзя смешивать разные типы данных (например, строку и число без int() или запятой в print).'
    elif isinstance(exc, ZeroDivisionError):
        friendly = 'На ноль делить нельзя!'
    elif isinstance(exc, EOFError):
        friendly = 'Программа запросила больше строк ввода (input), чем было передано.'
    elif isinstance(exc, _OutputLimitError):
        friendly = 'Программа вывела слишком много текста. Проверь, нет ли лишнего повторения.'
    else:
        friendly = f'Ошибка во время выполнения ({exc_type}). Проверь строку {lineno}.'

    clean_tb = f'Строка {lineno}: {exc_type}: {msg}'
    return {
        'errorType': exc_type,
        'friendlyError': friendly,
        'traceback': clean_tb,
        'lineNumber': lineno,
    }


def _normalize_output_lines(raw_text):
    text = raw_text.replace('\r\n', '\n').replace('\r', '\n')
    lines = [line.strip() for line in text.split('\n')]
    while lines and lines[0] == '':
        lines.pop(0)
    while lines and lines[-1] == '':
        lines.pop()
    return lines


def _build_safe_builtins(stdin_list, output_chunks, output_len_ref, include_prompt_in_output, interactive_mode):
    idx_ref = [0]

    def _safe_print(*args, sep=' ', end='\n'):
        piece = str(sep).join(str(a) for a in args) + str(end)
        output_len_ref[0] += len(piece)
        if output_len_ref[0] > MAX_OUTPUT_CHARS:
            raise _OutputLimitError('Output limit exceeded')
        output_chunks.append(piece)

    def _safe_input(prompt=''):
        prompt_str = '' if prompt is None else str(prompt)
        if idx_ref[0] >= len(stdin_list):
            if interactive_mode:
                raise _NeedInput(prompt_str)
            raise EOFError('Недостаточно входных данных для input()')
        val = str(stdin_list[idx_ref[0]])
        idx_ref[0] += 1
        if include_prompt_in_output:
            echo = f'{prompt_str}{val}\n'
            output_len_ref[0] += len(echo)
            if output_len_ref[0] > MAX_OUTPUT_CHARS:
                raise _OutputLimitError('Output limit exceeded')
            output_chunks.append(echo)
        return val

    return {
        'print': _safe_print,
        'input': _safe_input,
        'int': int,
        'float': float,
        'str': str,
        'bool': bool,
        'abs': abs,
        'min': min,
        'max': max,
        'round': round,
        'len': len,
        'range': range,
        'True': True,
        'False': False,
        'None': None,
    }


def _run_user_code(code, stdin_json):
    stdin_list = json.loads(stdin_json)
    tree, err = _check_sandbox(code)
    if err is not None:
        if isinstance(err, str):
            return json.dumps({
                'status': 'error',
                'stdout': '',
                'stderr': err,
                'friendlyError': err,
                'traceback': err,
                'lineNumber': 1,
            })
        return json.dumps({
            'status': 'error',
            'stdout': '',
            'stderr': err['traceback'],
            'friendlyError': err['friendlyError'],
            'traceback': err['traceback'],
            'lineNumber': err['lineNumber'],
        })

    compiled = compile(tree, filename='<код>', mode='exec')
    output_chunks = []
    output_len_ref = [0]
    safe_builtins = _build_safe_builtins(
        stdin_list=stdin_list,
        output_chunks=output_chunks,
        output_len_ref=output_len_ref,
        include_prompt_in_output=True,
        interactive_mode=True,
    )
    env = {'__builtins__': safe_builtins}

    try:
        exec(compiled, env, env)
        return json.dumps({
            'status': 'ok',
            'stdout': ''.join(output_chunks),
            'stderr': '',
        })
    except _NeedInput as need:
        return json.dumps({
            'status': 'need-input',
            'stdout': ''.join(output_chunks),
            'stderr': '',
            'prompt': need.prompt,
        })
    except Exception as exc:
        tb_frames = traceback.extract_tb(exc.__traceback__)
        info = _friendly_runtime_error(exc, tb_frames)
        return json.dumps({
            'status': 'error',
            'stdout': ''.join(output_chunks),
            'stderr': info['traceback'],
            'friendlyError': info['friendlyError'],
            'traceback': info['traceback'],
            'lineNumber': info['lineNumber'],
        })


def _check_single_test(code, required_ast_json, test_json):
    rules = json.loads(required_ast_json)
    test = json.loads(test_json)

    tree, err = _check_sandbox(code)
    if err is not None:
        msg = err if isinstance(err, str) else err['friendlyError']
        tb = err if isinstance(err, str) else err['traceback']
        return json.dumps({
            'astCheck': {
                'passed': False,
                'missingRules': [],
                'friendlyMessages': [msg],
                'sandboxError': msg,
            },
            'outcome': {
                'label': test['label'],
                'stdin': test['stdin'],
                'expectedLines': test['expectedLines'],
                'actualLines': [],
                'passed': False,
                'unitsEarned': 0,
                'error': tb,
                'friendlyError': msg,
                'traceback': tb,
            }
        })

    ast_res = _check_required_ast(tree, rules)
    compiled = compile(tree, filename='<код>', mode='exec')

    output_chunks = []
    output_len_ref = [0]
    safe_builtins = _build_safe_builtins(
        stdin_list=test['stdin'],
        output_chunks=output_chunks,
        output_len_ref=output_len_ref,
        include_prompt_in_output=False,  # Per spec: never mix input(prompt) into test stdout
        interactive_mode=False,
    )
    env = {'__builtins__': safe_builtins}

    try:
        exec(compiled, env, env)
        actual_lines = _normalize_output_lines(''.join(output_chunks))
        expected_lines = _normalize_output_lines('\n'.join(test['expectedLines']))
        passed = actual_lines == expected_lines
        units_earned = int(test['units']) if (passed and ast_res['passed']) else 0
        return json.dumps({
            'astCheck': ast_res,
            'outcome': {
                'label': test['label'],
                'stdin': test['stdin'],
                'expectedLines': expected_lines,
                'actualLines': actual_lines,
                'passed': passed,
                'unitsEarned': units_earned,
            }
        })
    except Exception as exc:
        tb_frames = traceback.extract_tb(exc.__traceback__)
        info = _friendly_runtime_error(exc, tb_frames)
        return json.dumps({
            'astCheck': ast_res,
            'outcome': {
                'label': test['label'],
                'stdin': test['stdin'],
                'expectedLines': _normalize_output_lines('\n'.join(test['expectedLines'])),
                'actualLines': _normalize_output_lines(''.join(output_chunks)),
                'passed': False,
                'unitsEarned': 0,
                'error': info['traceback'],
                'friendlyError': info['friendlyError'],
                'traceback': info['traceback'],
            }
        })
`;
