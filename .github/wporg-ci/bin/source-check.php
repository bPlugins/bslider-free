<?php
/**
 * Token-level checks for source-check.sh (CLI only, never shipped).
 *
 *   php source-check.php guard    <files...>   ABSPATH guard is the first statement and exits
 *   php source-check.php handlers <files...>   AJAX / admin-post handlers check a nonce and a capability
 *   php source-check.php rest     <files...>   register_rest_route() has a real permission_callback
 *
 * Prints "level<TAB>file<TAB>line<TAB>message" per finding.
 */

if (PHP_SAPI !== 'cli') {
	exit;
}

const NONCE_FUNCS = ['check_ajax_referer', 'check_admin_referer', 'wp_verify_nonce'];
const CAP_FUNCS = ['current_user_can', 'user_can', 'current_user_can_for_blog'];

function bpl_sc_out($level, $file, $line, $msg)
{
	echo $level, "\t", $file, "\t", (int) $line, "\t", $msg, "\n";
}

/** Tokens without whitespace and comments. */
function bpl_sc_tokens($file)
{
	$skip = [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT, T_OPEN_TAG, T_INLINE_HTML];
	$out = [];
	$line = 1;
	foreach (token_get_all(file_get_contents($file)) as $t) {
		if (is_array($t)) {
			$line = $t[2];
			if (in_array($t[0], $skip, true)) {
				continue;
			}
			$out[] = [$t[0], $t[1], $line];
		} else {
			$out[] = [null, $t, $line];
		}
	}
	return $out;
}

function bpl_sc_unquote($s)
{
	return preg_match('/^([\'"])(.*)\1$/s', $s, $m) ? stripcslashes($m[2]) : $s;
}

/** Index of the token closing the bracket opened at $i. */
function bpl_sc_close($t, $i)
{
	$depth = 0;
	for ($n = count($t); $i < $n; $i++) {
		$s = $t[$i][1];
		if ('(' === $s || '[' === $s || '{' === $s || in_array($t[$i][0], [T_CURLY_OPEN, T_DOLLAR_OPEN_CURLY_BRACES], true)) {
			$depth++;
		} elseif (')' === $s || ']' === $s || '}' === $s) {
			if (--$depth === 0) {
				return $i;
			}
		}
	}
	return $n - 1;
}

/** Name of the function called at token $i (handles namespaced names on PHP 7.4 and 8). */
function bpl_sc_call_name($t, $i)
{
	if (!in_array($t[$i][0], [T_STRING, defined('T_NAME_FULLY_QUALIFIED') ? T_NAME_FULLY_QUALIFIED : -1, defined('T_NAME_QUALIFIED') ? T_NAME_QUALIFIED : -1], true)) {
		return null;
	}
	if (!isset($t[$i + 1]) || '(' !== $t[$i + 1][1]) {
		return null;
	}
	$prev = $i > 0 ? $t[$i - 1][0] : null;
	if (T_FUNCTION === $prev) {
		return null;
	}
	return strtolower(ltrim(substr(strrchr('\\' . $t[$i][1], '\\'), 1), '\\'));
}

function cmd_guard($files)
{
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		$n = count($t);
		$i = 0;
		// namespace / use / declare must come before the guard.
		while ($i < $n && in_array($t[$i][0], [T_NAMESPACE, T_USE, T_DECLARE], true)) {
			$depth = 0;
			for (; $i < $n; $i++) {
				$s = $t[$i][1];
				if ('(' === $s) {
					$depth++;
				} elseif (')' === $s) {
					$depth--;
				} elseif (';' === $s && 0 === $depth) {
					$i++;
					break;
				}
			}
		}
		if ($i >= $n) {
			continue;
		}
		$code = '';
		for ($j = $i; $j < $n && $j < $i + 16; $j++) {
			$code .= $t[$j][1];
		}
		$code = strtolower($code);
		$abs = 'defined\([\'"](abspath|wp_uninstall_plugin)[\'"]\)';
		if (preg_match("/^if\(!$abs\)\{?(exit|die)\b/", $code) || preg_match("/^$abs(\|\||or)(exit|die)\b/", $code)) {
			continue;
		}
		if (preg_match("/^if\(!$abs(\|\||&&|or|and)/", $code) || preg_match("/^if\(!$abs\)\{?return\b/", $code)) {
			bpl_sc_out('error', $file, $t[$i][2], "ABSPATH guard must stand alone and exit: if (!defined('ABSPATH')) { exit; } (put any return condition on its own line after it)");
		} else {
			bpl_sc_out('error', $file, $t[$i][2], "First statement is not the ABSPATH guard: put if (!defined('ABSPATH')) { exit; } first");
		}
	}
}

/** Functions and methods of a file: lowercase name => [start, end] token range of the body. */
function bpl_sc_functions($t)
{
	$fns = [];
	for ($i = 0, $n = count($t); $i < $n; $i++) {
		if (T_FUNCTION !== $t[$i][0] || !isset($t[$i + 1]) || T_STRING !== $t[$i + 1][0]) {
			continue;
		}
		for ($j = $i + 2; $j < $n && '{' !== $t[$j][1] && ';' !== $t[$j][1]; $j++) {
		}
		if ($j < $n && '{' === $t[$j][1]) {
			$fns[strtolower($t[$i + 1][1])] = [$j, bpl_sc_close($t, $j)];
		}
	}
	return $fns;
}

/** Whether a body calls one of $funcs, directly or through a function of the same file (one level). */
function bpl_sc_calls($t, $fns, $range, $funcs, $depth = 1)
{
	for ($i = $range[0]; $i <= $range[1]; $i++) {
		$name = bpl_sc_call_name($t, $i);
		if (null === $name) {
			continue;
		}
		if (in_array($name, $funcs, true)) {
			return true;
		}
		if ($depth > 0 && isset($fns[$name]) && bpl_sc_calls($t, $fns, $fns[$name], $funcs, $depth - 1)) {
			return true;
		}
	}
	return false;
}

/** Callback names hooked to wp_ajax_nopriv_* or admin_post_nopriv_* in a file: public handlers. */
function bpl_sc_public_callbacks($t)
{
	$out = [];
	for ($i = 0, $n = count($t); $i < $n; $i++) {
		if ('add_action' !== bpl_sc_call_name($t, $i)) {
			continue;
		}
		$close = bpl_sc_close($t, $i + 1);
		$hook = null;
		$cb = null;
		for ($k = $i + 2; $k < $close; $k++) {
			if (T_CONSTANT_ENCAPSED_STRING !== $t[$k][0]) {
				continue;
			}
			if (null === $hook) {
				$hook = bpl_sc_unquote($t[$k][1]);
			} else {
				$cb = bpl_sc_unquote($t[$k][1]);
			}
		}
		if ($hook && $cb && preg_match('/^(wp_ajax|admin_post)_nopriv_/', $hook)) {
			$out[strtolower(substr(strrchr(':' . $cb, ':'), 1))] = true;
		}
	}
	return $out;
}

function cmd_handlers($files)
{
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		$fns = null;
		$public_cbs = bpl_sc_public_callbacks($t);
		for ($i = 0, $n = count($t); $i < $n; $i++) {
			if ('add_action' !== bpl_sc_call_name($t, $i)) {
				continue;
			}
			$open = $i + 1;
			$close = bpl_sc_close($t, $open);
			// Hook name: the first string of the first argument.
			$hook = null;
			$comma = null;
			for ($j = $open + 1, $depth = 0; $j < $close; $j++) {
				$s = $t[$j][1];
				if (in_array($s, ['(', '['], true)) {
					$depth++;
				} elseif (in_array($s, [')', ']'], true)) {
					$depth--;
				} elseif (',' === $s && 0 === $depth) {
					$comma = $j;
					break;
				} elseif (null === $hook && T_CONSTANT_ENCAPSED_STRING === $t[$j][0]) {
					$hook = bpl_sc_unquote($s);
				} elseif (null !== $hook && T_STRING === $t[$j][0] && preg_match('/_$/', $hook)) {
					$hook .= '{' . $s . '}';
				}
			}
			if (null === $hook || null === $comma || !preg_match('/^(wp_ajax_|admin_post_)(nopriv_)?/', $hook, $m)) {
				continue;
			}
			$public = !empty($m[2]);
			// Callback: the last string of the second argument ('fn', [$this, 'm'], 'Class::m').
			$cb = null;
			for ($j = $comma + 1, $depth = 0; $j < $close; $j++) {
				$s = $t[$j][1];
				if (in_array($s, ['(', '['], true)) {
					$depth++;
				} elseif (in_array($s, [')', ']'], true)) {
					$depth--;
				} elseif (',' === $s && 0 === $depth) {
					break;
				} elseif (T_CONSTANT_ENCAPSED_STRING === $t[$j][0]) {
					$cb = bpl_sc_unquote($s);
				}
			}
			$line = $t[$i][2];
			if (null === $cb) {
				bpl_sc_out('warning', $file, $line, "$hook: callback is not a named function or method; check its nonce and capability by hand");
				continue;
			}
			$name = substr(strrchr(':' . $cb, ':'), 1);
			$key = strtolower($name);
			if (null === $fns) {
				$fns = bpl_sc_functions($t);
			}
			if (!isset($fns[$key])) {
				bpl_sc_out('warning', $file, $line, "$hook: handler $name() is not in this file; check its nonce and capability by hand");
				continue;
			}
			// A handler that only reads (it saves, deletes and sends nothing) is a warning; one that changes data an error.
			$writes = bpl_sc_calls($t, $fns, $fns[$key], array_merge(BPL_WRITE_FUNCS, ['update_post_meta', 'delete_post_meta', 'add_post_meta', 'update_user_meta', 'delete_user_meta', 'update_term_meta', 'wp_mail', 'wp_delete_attachment', 'wp_insert_attachment', 'media_handle_sideload', 'wp_handle_upload', 'insert', 'update', 'delete', 'replace', 'query']), 1);
			$level = $writes ? 'error' : 'warning';
			$note = $writes ? '' : ' (it only reads; still check who may see what it returns)';
			if (!bpl_sc_calls($t, $fns, $fns[$key], NONCE_FUNCS)) {
				bpl_sc_out($level, $file, $line, "$hook: handler $name() verifies no nonce (check_ajax_referer / check_admin_referer / wp_verify_nonce)$note");
			}
			// Hooked for visitors too (nopriv): a public handler, where a nonce is the right check.
			if (!$public && !isset($public_cbs[$key]) && !bpl_sc_calls($t, $fns, $fns[$key], CAP_FUNCS)) {
				bpl_sc_out($level, $file, $line, "$hook: handler $name() checks no capability (current_user_can); a nonce is not authorization$note");
			}
		}
	}
}

function cmd_rest($files)
{
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		for ($i = 0, $n = count($t); $i < $n; $i++) {
			if ('register_rest_route' !== bpl_sc_call_name($t, $i)) {
				continue;
			}
			$close = bpl_sc_close($t, $i + 1);
			$has = false;
			for ($j = $i + 2; $j < $close; $j++) {
				if (T_CONSTANT_ENCAPSED_STRING !== $t[$j][0] || 'permission_callback' !== bpl_sc_unquote($t[$j][1])) {
					continue;
				}
				$has = true;
				$value = isset($t[$j + 2]) && T_DOUBLE_ARROW === $t[$j + 1][0] ? $t[$j + 2] : null;
				if ($value && T_CONSTANT_ENCAPSED_STRING === $value[0] && '__return_true' === bpl_sc_unquote($value[1])) {
					// A public route may read public data; one that writes never may.
					$code = '';
					for ($k = $i + 2; $k < $close; $k++) {
						$code .= $t[$k][1];
					}
					if (preg_match('/POST|PUT|PATCH|DELETE|EDITABLE|CREATABLE|DELETABLE|ALLMETHODS/i', $code) || !preg_match('/[\'"]methods[\'"]/', $code)) {
						bpl_sc_out('error', $file, $t[$j][2], "REST route that writes (or sets no methods) has permission_callback __return_true; check a capability");
					} else {
						bpl_sc_out('warning', $file, $t[$j][2], "Public REST route (__return_true): it must return only data anyone may see, and never take an option key or a URL from the request");
					}
				}
			}
			if (!$has) {
				bpl_sc_out('error', $file, $t[$i][2], 'register_rest_route() without a permission_callback in the call');
			}
		}
	}
}

const BPL_REQUEST_VARS = ['$_GET', '$_POST', '$_REQUEST', '$_COOKIE', '$_FILES', '$_SERVER'];
const BPL_REQUEST_CALLS = ['get_param', 'get_params', 'get_json_params', 'get_body_params', 'get_query_params', 'get_file_params', 'get_body'];
const BPL_KEY_FUNCS = ['get_option', 'update_option', 'add_option', 'delete_option', 'get_site_option', 'update_site_option', 'add_site_option', 'delete_site_option', 'get_transient', 'set_transient', 'delete_transient', 'get_site_transient', 'set_site_transient', 'delete_site_transient'];
const BPL_WRITE_FUNCS = ['update_option', 'add_option', 'delete_option', 'update_site_option', 'add_site_option', 'delete_site_option', 'set_transient', 'delete_transient', 'set_site_transient', 'delete_site_transient', 'wp_insert_user', 'wp_update_user', 'wp_delete_user', 'wp_delete_post', 'wp_insert_post', 'wp_update_post', 'update_user_meta', 'activate_plugin', 'switch_theme', 'wp_set_current_user'];

/** Whether tokens [$a, $b) read request data or a tainted variable. */
const BPL_NUMERIC = ['absint', 'intval', 'floatval', 'boolval', 'md5', 'sha1', 'hash', 'wp_hash', 'crc32', 'count', 'is_numeric', 'in_array', 'array_key_exists', 'isset', 'empty', 'rest_sanitize_boolean', 'wp_validate_boolean'];

function bpl_sc_tainted($t, $a, $b, $tainted)
{
	for ($k = $a; $k < $b; $k++) {
		// A number, a hash or a yes/no can't choose an arbitrary key.
		if (T_STRING === $t[$k][0] && isset($t[$k + 1]) && '(' === $t[$k + 1][1] && in_array(strtolower($t[$k][1]), BPL_NUMERIC, true)) {
			$k = bpl_sc_close($t, $k + 1);
			continue;
		}
		if (in_array($t[$k][0], [T_INT_CAST, T_DOUBLE_CAST, T_BOOL_CAST, T_ISSET, T_EMPTY], true)) {
			$k = isset($t[$k + 1]) && '(' === $t[$k + 1][1] ? bpl_sc_close($t, $k + 1) : $k + 1;
			continue;
		}
		if (T_VARIABLE === $t[$k][0] && (in_array($t[$k][1], BPL_REQUEST_VARS, true) || isset($tainted[$t[$k][1]]))) {
			return true;
		}
		if (T_STRING === $t[$k][0] && in_array(strtolower($t[$k][1]), BPL_REQUEST_CALLS, true) && $k > 0 && T_OBJECT_OPERATOR === $t[$k - 1][0]) {
			return true;
		}
		// $request['key'] on a WP_REST_Request
		if (T_VARIABLE === $t[$k][0] && '$request' === $t[$k][1] && isset($t[$k + 1]) && '[' === $t[$k + 1][1]) {
			return true;
		}
	}
	return false;
}

/** End of the statement starting at $i (index of the ';' at depth 0). */
function bpl_sc_statement_end($t, $i, $limit)
{
	$depth = 0;
	for ($k = $i; $k < $limit; $k++) {
		$s = $t[$k][1];
		if ('(' === $s || '[' === $s || '{' === $s) {
			$depth++;
		} elseif (')' === $s || ']' === $s || '}' === $s) {
			$depth--;
		} elseif (';' === $s && $depth <= 0) {
			return $k;
		}
	}
	return $limit;
}

/** Variables assigned from request data inside a body, followed through plain assignments. */
function bpl_sc_taint($t, $range)
{
	$tainted = [];
	for ($pass = 0; $pass < 3; $pass++) {
		for ($k = $range[0]; $k <= $range[1]; $k++) {
			if (T_VARIABLE !== $t[$k][0] || !isset($t[$k + 1]) || !in_array($t[$k + 1][1], ['=', '.='], true)) {
				continue;
			}
			$end = bpl_sc_statement_end($t, $k + 2, $range[1]);
			if (bpl_sc_tainted($t, $k + 2, $end, $tainted)) {
				$tainted[$t[$k][1]] = true;
			}
		}
	}
	return $tainted;
}

/** Bodies of named functions, methods and closures: list of [start, end, name]. */
function bpl_sc_bodies($t)
{
	$out = [];
	for ($i = 0, $n = count($t); $i < $n; $i++) {
		if (T_FUNCTION !== $t[$i][0]) {
			continue;
		}
		$name = isset($t[$i + 1]) && T_STRING === $t[$i + 1][0] ? $t[$i + 1][1] : '{closure}';
		for ($j = $i + 1; $j < $n && '{' !== $t[$j][1] && ';' !== $t[$j][1]; $j++) {
		}
		if ($j < $n && '{' === $t[$j][1]) {
			$out[] = [$j, bpl_sc_close($t, $j), $name];
		}
	}
	return $out;
}

/** First argument tokens [$a, $b) of the call whose name is at $i. */
function bpl_sc_first_arg($t, $i)
{
	$open = $i + 1;
	$close = bpl_sc_close($t, $open);
	$depth = 0;
	for ($k = $open + 1; $k < $close; $k++) {
		$s = $t[$k][1];
		if ('(' === $s || '[' === $s) {
			$depth++;
		} elseif (')' === $s || ']' === $s) {
			$depth--;
		} elseif (',' === $s && 0 === $depth) {
			return [$open + 1, $k, $close];
		}
	}
	return [$open + 1, $close, $close];
}

/** Whether the argument passes through a helper of this file that hashes or signs its input (a key built from a hash). */
function bpl_sc_hashed_by_helper($t, $a, $b)
{
	static $cache = [];
	$fns = bpl_sc_functions($t);
	for ($k = $a; $k < $b; $k++) {
		$name = bpl_sc_call_name($t, $k);
		if (null === $name || !isset($fns[$name])) {
			continue;
		}
		if (bpl_sc_calls($t, $fns, $fns[$name], ['md5', 'sha1', 'hash', 'hash_hmac', 'wp_hash', 'crc32', 'absint', 'intval'], 1)) {
			return true;
		}
	}
	return false;
}

/** A request never chooses an option or transient key, not even through a variable. */
function cmd_optionkeys($files)
{
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		foreach (bpl_sc_bodies($t) as $body) {
			$tainted = bpl_sc_taint($t, $body);
			for ($k = $body[0]; $k <= $body[1]; $k++) {
				$name = bpl_sc_call_name($t, $k);
				if (null === $name || !in_array($name, BPL_KEY_FUNCS, true)) {
					continue;
				}
				list($a, $b) = bpl_sc_first_arg($t, $k);
				if (bpl_sc_tainted($t, $a, $b, $tainted) && !bpl_sc_hashed_by_helper($t, $a, $b)) {
					bpl_sc_out('error', $file, $t[$k][2], "$name(): the request chooses the option or transient key (in {$body[2]}()); use a fixed key or an allowlist");
				}
			}
		}
	}
}

/** Request data never picks the URL of a server-side request (SSRF), and TLS stays verified. */
function cmd_ssrf($files)
{
	$http = ['wp_remote_get', 'wp_remote_post', 'wp_remote_request', 'wp_remote_head', 'wp_safe_remote_get', 'wp_safe_remote_post', 'wp_safe_remote_request', 'wp_safe_remote_head', 'download_url', 'file_get_contents', 'curl_init', 'fopen', 'wp_oembed_get'];
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		foreach (bpl_sc_bodies($t) as $body) {
			$tainted = bpl_sc_taint($t, $body);
			for ($k = $body[0]; $k <= $body[1]; $k++) {
				$name = bpl_sc_call_name($t, $k);
				if (null === $name || !in_array($name, $http, true)) {
					continue;
				}
				list($a, $b) = bpl_sc_first_arg($t, $k);
				if (bpl_sc_tainted($t, $a, $b, $tainted)) {
					bpl_sc_out('error', $file, $t[$k][2], "$name(): the request chooses the URL or path (in {$body[2]}()); allowlist the host, or build the URL from fixed parts (SSRF)");
				}
			}
		}
	}
}

/** Functions that verify a nonce and then write data must check a capability too. */
function cmd_noncecap($files)
{
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		$fns = bpl_sc_functions($t);
		$public_cbs = bpl_sc_public_callbacks($t);
		foreach ($fns as $name => $range) {
			if (isset($public_cbs[$name])) {
				continue;
			}
			if (!bpl_sc_calls($t, $fns, $range, NONCE_FUNCS, 0) || !bpl_sc_calls($t, $fns, $range, BPL_WRITE_FUNCS, 1)) {
				continue;
			}
			if (!bpl_sc_calls($t, $fns, $range, CAP_FUNCS, 1)) {
				bpl_sc_out('error', $file, $t[$range[0]][2], "$name() verifies a nonce and saves data, but checks no capability (current_user_can); a nonce is not authorization");
			}
		}
	}
}

/** register_setting() needs a sanitize_callback. */
function cmd_settings($files)
{
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		for ($i = 0, $n = count($t); $i < $n; $i++) {
			if ('register_setting' !== bpl_sc_call_name($t, $i)) {
				continue;
			}
			$close = bpl_sc_close($t, $i + 1);
			$args = 1;
			$depth = 0;
			$code = '';
			for ($k = $i + 2; $k < $close; $k++) {
				$s = $t[$k][1];
				$code .= $s;
				if ('(' === $s || '[' === $s) {
					$depth++;
				} elseif (')' === $s || ']' === $s) {
					$depth--;
				} elseif (',' === $s && 0 === $depth) {
					$args++;
				}
			}
			$third = $args >= 3 ? substr($code, strrpos($code, ',') + 1) : '';
			if ($args < 3) {
				bpl_sc_out('error', $file, $t[$i][2], 'register_setting() without a sanitize_callback: pass an args array with sanitize_callback as the third argument');
			} elseif (preg_match('/^\s*(\[|array\()/i', $third) && false === stripos($code, 'sanitize_callback')) {
				bpl_sc_out('error', $file, $t[$i][2], 'register_setting() arguments have no sanitize_callback');
			}
		}
	}
}

/** ob_start() is closed in the same function (an output filter callback is fine). */
function cmd_obstart($files)
{
	$closers = ['ob_get_clean', 'ob_end_clean', 'ob_end_flush', 'ob_get_flush'];
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		foreach (bpl_sc_bodies($t) as $body) {
			$open = null;
			$closed = false;
			for ($k = $body[0]; $k <= $body[1]; $k++) {
				$name = bpl_sc_call_name($t, $k);
				if ('ob_start' === $name && isset($t[$k + 2]) && ')' === $t[$k + 2][1]) {
					$open = $open ?: $k;
				} elseif (null !== $name && in_array($name, $closers, true)) {
					$closed = true;
				}
			}
			if ($open && !$closed) {
				bpl_sc_out('warning', $file, $t[$open][2], "ob_start() in {$body[2]}() is never closed there (ob_get_clean / ob_end_clean); an open buffer breaks other output");
			}
		}
	}
}

/** Shortcodes that show a post by ID must check it is viewable (status, password, read_post). */
function cmd_shortcodes($files)
{
	$fetch = ['get_post', 'get_posts', 'get_post_meta', 'get_the_content', 'get_post_field', 'parse_blocks', 'wc_get_product'];
	$checks = ['post_password_required', 'current_user_can', 'get_post_status', 'is_post_publicly_viewable', 'is_post_status_viewable', 'isviewable', 'is_viewable'];
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		$fns = null;
		for ($i = 0, $n = count($t); $i < $n; $i++) {
			if ('add_shortcode' !== bpl_sc_call_name($t, $i)) {
				continue;
			}
			$close = bpl_sc_close($t, $i + 1);
			$cb = null;
			for ($k = $close - 1; $k > $i; $k--) {
				if (T_CONSTANT_ENCAPSED_STRING === $t[$k][0]) {
					$cb = strtolower(substr(strrchr(':' . bpl_sc_unquote($t[$k][1]), ':'), 1));
					break;
				}
			}
			if (null === $fns) {
				$fns = bpl_sc_functions($t);
			}
			if (null === $cb || !isset($fns[$cb])) {
				continue;
			}
			$range = $fns[$cb];
			$code = '';
			for ($k = $range[0]; $k <= $range[1]; $k++) {
				$code .= $t[$k][1];
			}
			if (bpl_sc_calls($t, $fns, $range, $fetch, 1) && preg_match('/\$atts|\$attributes|\$attr\b/', $code)
				&& !bpl_sc_calls($t, $fns, $range, $checks, 1) && !preg_match("/post_status['\"]\s*=>\s*['\"]publish/", $code)) {
				bpl_sc_out('warning', $file, $t[$i][2], "Shortcode handler $cb() loads a post from its attributes without checking it is published and readable (status, post_password_required, current_user_can('read_post'))");
			}
		}
	}
}

/** Bundled PHP libraries declare global classes only behind a class_exists() guard. */
function cmd_classguard($files)
{
	foreach ($files as $file) {
		$t = bpl_sc_tokens($file);
		$namespaced = false;
		foreach ($t as $tok) {
			if (T_NAMESPACE === $tok[0]) {
				$namespaced = true;
				break;
			}
		}
		if ($namespaced) {
			continue;
		}
		$depth = 0;
		$guarded = false;
		for ($i = 0, $n = count($t); $i < $n; $i++) {
			$s = $t[$i][1];
			if ('{' === $s || T_CURLY_OPEN === $t[$i][0]) {
				$depth++;
			} elseif ('}' === $s) {
				$depth--;
			} elseif (T_STRING === $t[$i][0] && in_array(strtolower($s), ['class_exists', 'function_exists', 'interface_exists', 'trait_exists'], true)) {
				$guarded = true;
			} elseif (T_CLASS === $t[$i][0] && 0 === $depth && isset($t[$i + 1]) && T_STRING === $t[$i + 1][0] && !$guarded
				&& !(isset($t[$i - 1]) && T_DOUBLE_COLON === $t[$i - 1][0])) {
				bpl_sc_out('warning', $file, $t[$i][2], "Bundled library class {$t[$i + 1][1]} is declared without a class_exists() guard or a namespace; another plugin's copy of it would fatal");
				break;
			}
		}
	}
}

$cmd = isset($argv[1]) ? $argv[1] : '';
$files = array_slice($argv, 2);
switch ($cmd) {
	case 'guard':
		cmd_guard($files);
		break;
	case 'handlers':
		cmd_handlers($files);
		break;
	case 'rest':
		cmd_rest($files);
		break;
	case 'optionkeys':
	case 'ssrf':
	case 'noncecap':
	case 'settings':
	case 'obstart':
	case 'shortcodes':
	case 'classguard':
		call_user_func('cmd_' . $cmd, $files);
		break;
	default:
		fwrite(STDERR, "usage: php source-check.php guard|handlers|rest|optionkeys|ssrf|noncecap|settings|obstart|shortcodes|classguard <files...>\n");
		exit(2);
}
