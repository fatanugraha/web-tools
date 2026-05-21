const std = @import("std");

const allocator = std.heap.wasm_allocator;

const Mode = enum {
    format,
    minify,
};

var result: []u8 = &[_]u8{};
var result_error: u32 = 0;

export fn alloc(len: usize) usize {
    if (len == 0) return 1;
    const memory = allocator.alloc(u8, len) catch return 0;
    return @intFromPtr(memory.ptr);
}

export fn free(ptr_value: usize, len: usize) void {
    if (ptr_value == 0 or len == 0) return;
    const ptr: [*]u8 = @ptrFromInt(ptr_value);
    allocator.free(ptr[0..len]);
}

export fn clear_result() void {
    if (result.len != 0) {
        allocator.free(result);
    }

    result = &[_]u8{};
    result_error = 0;
}

export fn result_ptr() usize {
    return @intFromPtr(result.ptr);
}

export fn result_len() usize {
    return result.len;
}

export fn result_is_error() u32 {
    return result_error;
}

export fn transform_json(input_ptr: usize, input_len: usize, mode_raw: u32, indent_raw: u32) u32 {
    clear_result();

    const input_memory: [*]const u8 = @ptrFromInt(input_ptr);
    const input = input_memory[0..input_len];
    const mode: Mode = if (mode_raw == 1) .minify else .format;

    var parsed = std.json.parseFromSlice(std.json.Value, allocator, input, .{
        .parse_numbers = false,
    }) catch |err| {
        storeError(err, "Invalid JSON") catch {};
        return 1;
    };
    defer parsed.deinit();

    var output: std.Io.Writer.Allocating = .init(allocator);
    defer output.deinit();

    std.json.Stringify.value(parsed.value, .{
        .whitespace = whitespaceFor(mode, indent_raw),
    }, &output.writer) catch |err| {
        storeError(err, "Unable to stringify JSON") catch {};
        return 2;
    };

    result = output.toOwnedSlice() catch {
        storeMessage("Out of memory", true) catch {};
        return 2;
    };
    result_error = 0;
    return 0;
}

fn whitespaceFor(mode: Mode, indent_raw: u32) @FieldType(std.json.Stringify.Options, "whitespace") {
    if (mode == .minify or indent_raw == 0) return .minified;

    return switch (indent_raw) {
        1 => .indent_1,
        2 => .indent_2,
        3 => .indent_3,
        4...7 => .indent_4,
        else => .indent_8,
    };
}

fn storeError(err: anyerror, prefix: []const u8) !void {
    if (err == error.OutOfMemory) {
        try storeMessage("Out of memory", true);
        return;
    }

    clear_result();
    result = try std.fmt.allocPrint(allocator, "{s}: {s}", .{ prefix, @errorName(err) });
    result_error = 1;
}

fn storeMessage(message: []const u8, is_error: bool) !void {
    clear_result();
    result = try allocator.dupe(u8, message);
    result_error = if (is_error) 1 else 0;
}
