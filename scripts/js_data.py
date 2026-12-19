"""js_data.py — 사이트 데이터(products.js / details.js / features.js / box.js)를
Python에서 읽어 오는 작은 평가기.

빌드 스크립트(generate-seo-pages.py)가 Node 없이도 사이트와 같은 데이터를
쓰도록, esprima로 만든 AST에서 리터럴·객체·배열·간단한 함수만 실행한다.
"""
import esprima


class _Undefined:
    def __repr__(self):
        return "undefined"


UNDEF = _Undefined()


class Env:
    def __init__(self, parent=None, values=None):
        self.parent = parent
        self.values = dict(values or {})

    def get(self, name):
        if name in self.values:
            return self.values[name]
        if self.parent is not None:
            return self.parent.get(name)
        return UNDEF

    def set(self, name, value):
        self.values[name] = value


class JsFunction:
    def __init__(self, params, body, env, is_arrow):
        self.params = params
        self.body = body
        self.env = env
        self.is_arrow = is_arrow

    def __call__(self, *args):
        local = Env(self.env)
        for i, p in enumerate(self.params):
            local.set(p, args[i] if i < len(args) else UNDEF)
        return _exec_body(self.body, local, self.is_arrow)


def _exec_body(node, env, is_arrow_expr=False):
    if node.type == "BlockStatement":
        result = UNDEF
        for stmt in node.body:
            result = _exec(stmt, env)
            if isinstance(result, _Return):
                return result.value
        return result
    # 화살표 함수의 식 본문
    return _eval(node, env)


class _Return:
    def __init__(self, value):
        self.value = value


def _exec(node, env):
    t = node.type
    if t == "ExpressionStatement":
        return _eval(node.expression, env)
    if t == "VariableDeclaration":
        for d in node.declarations:
            val = _eval(d.init, env) if d.init is not None else UNDEF
            env.set(d.id.name, val)
        return UNDEF
    if t == "FunctionDeclaration":
        env.set(node.id.name, JsFunction([p.name for p in node.params], node.body, env, False))
        return UNDEF
    if t == "ReturnStatement":
        val = _eval(node.argument, env) if node.argument is not None else UNDEF
        return _Return(val)
    if t == "BlockStatement":
        return _exec_body(node, env)
    if t == "IfStatement":
        cond = _eval(node.test, env)
        if _truthy(cond):
            return _exec(node.consequent, env)
        if node.alternate is not None:
            return _exec(node.alternate, env)
        return UNDEF
    if t == "EmptyStatement":
        return UNDEF
    raise NotImplementedError("stmt " + t)


def _truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v != 0
    if isinstance(v, str):
        return len(v) > 0
    return True


def _member(obj, prop):
    if isinstance(obj, dict):
        return obj.get(prop, UNDEF)
    if isinstance(obj, list):
        if isinstance(prop, int):
            return obj[prop] if 0 <= prop < len(obj) else UNDEF
        return UNDEF
    if isinstance(obj, str):
        return UNDEF
    return UNDEF


def _eval(node, env):
    t = node.type
    if t == "Literal":
        return node.value
    if t == "TemplateLiteral":
        out = []
        for i, q in enumerate(node.quasis):
            out.append(q.value.c)
            if i < len(node.expressions):
                out.append(_to_str(_eval(node.expressions[i], env)))
        return "".join(out)
    if t == "Identifier":
        if node.name == "undefined":
            return UNDEF
        return env.get(node.name)
    if t == "ObjectExpression":
        d = {}
        for p in node.properties:
            if p.key.type == "Identifier":
                k = p.key.name
            else:
                k = str(p.key.value)
            d[k] = _eval(p.value, env)
        return d
    if t == "ArrayExpression":
        return [_eval(e, env) if e is not None else None for e in node.elements]
    if t == "MemberExpression":
        obj = _eval(node.object, env)
        if node.computed:
            prop = _eval(node.property, env)
        elif node.property.type == "Identifier":
            prop = node.property.name
        else:
            prop = node.property.value
        return _member(obj, prop)
    if t == "CallExpression":
        fn = _eval(node.callee, env)
        args = [_eval(a, env) for a in node.arguments]
        if not callable(fn):
            raise NotImplementedError("call non-function")
        return fn(*args)
    if t in ("ArrowFunctionExpression", "FunctionExpression"):
        params = [p.name for p in node.params]
        return JsFunction(params, node.body, env, t == "ArrowFunctionExpression")
    if t == "BinaryExpression":
        a = _eval(node.left, env)
        b = _eval(node.right, env)
        op = node.operator
        if op == "+":
            if isinstance(a, str) or isinstance(b, str):
                return _to_str(a) + _to_str(b)
            return a + b
        if op == "-":
            return a - b
        if op == "===":
            return a == b
        if op == "==":
            return a == b
        if op == "!==":
            return a != b
        if op == "||":
            return a if _truthy(a) else b
        raise NotImplementedError("binary " + op)
    if t == "LogicalExpression":
        a = _eval(node.left, env)
        if node.operator == "||":
            return a if _truthy(a) else _eval(node.right, env)
        if node.operator == "&&":
            return _eval(node.right, env) if _truthy(a) else a
        raise NotImplementedError("logical " + node.operator)
    if t == "UnaryExpression":
        v = _eval(node.argument, env)
        if node.operator == "-":
            return -v
        if node.operator == "!":
            return not _truthy(v)
        if node.operator == "typeof":
            return "undefined" if v is UNDEF else type(v).__name__
        raise NotImplementedError("unary " + node.operator)
    if t == "ConditionalExpression":
        return _eval(node.consequent, env) if _truthy(_eval(node.test, env)) else _eval(node.alternate, env)
    if t == "AssignmentExpression":
        val = _eval(node.right, env)
        if node.left.type == "Identifier":
            env.set(node.left.name, val)
            return val
        if node.left.type == "MemberExpression":
            obj = _eval(node.left.object, env)
            if node.left.computed:
                prop = _eval(node.left.property, env)
            elif node.left.property.type == "Identifier":
                prop = node.left.property.name
            else:
                prop = node.left.property.value
            if isinstance(obj, dict):
                obj[prop] = val
                return val
            if isinstance(obj, list):
                obj[int(prop)] = val
                return val
        raise NotImplementedError("assign " + node.left.type)
    if t == "NewExpression":
        raise NotImplementedError("new")
    raise NotImplementedError("expr " + t)


def _to_str(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def run_script(src, globals_env=None):
    """스크립트를 실행하고 window 객체(dict)를 돌려준다."""
    tree = esprima.parseScript(src)
    g = globals_env if globals_env is not None else Env()
    window = g.get("window") if globals_env is not None else UNDEF
    if window is UNDEF:
        window = {}
        g.set("window", window)
    for stmt in tree.body:
        _exec(stmt, g)
    return window


def load_site_data(root):
    """저장소 루트에서 window.SHOP / DETAILS / FEATURES / BOX 를 읽는다."""
    import os
    window = {}

    def run_file(name):
        p = os.path.join(root, name)
        with open(p, encoding="utf-8") as f:
            return run_script(f.read(), Env(values={"window": window}))

    for name in ("products.js", "details.js", "box.js", "features.js"):
        run_file(name)
    return {
        "SHOP": window.get("SHOP"),
        "DETAILS": window.get("DETAILS", {}),
        "BOX": window.get("BOX", {}),
        "FEATURES": window.get("FEATURES", {}),
    }


if __name__ == "__main__":
    import json
    import sys
    data = load_site_data(sys.argv[1] if len(sys.argv) > 1 else ".")
    print(len(data["SHOP"]["products"]), len(data["DETAILS"]), len(data["FEATURES"]))
