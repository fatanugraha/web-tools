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

export fn transform_json(input_ptr: usize, input_len: usize, mode_raw: u32, indent_raw: u32, sort_raw: u32) u32 {
    clear_result();

    const input_memory: [*]const u8 = @ptrFromInt(input_ptr);
    const input = input_memory[0..input_len];
    const mode: Mode = if (mode_raw == 1) .minify else .format;
    const sort_keys = sort_raw != 0;

    var parsed = std.json.parseFromSlice(std.json.Value, allocator, input, .{
        .parse_numbers = false,
    }) catch |err| {
        storeError(err, "Invalid JSON") catch {};
        return 1;
    };
    defer parsed.deinit();

    var output: std.Io.Writer.Allocating = .init(allocator);
    defer output.deinit();

    const stringify_options: std.json.Stringify.Options = .{
        .whitespace = whitespaceFor(mode, indent_raw),
    };

    if (sort_keys) {
        var stringify: std.json.Stringify = .{
            .writer = &output.writer,
            .options = stringify_options,
        };

        writeSortedValue(&stringify, parsed.value) catch |err| {
            storeError(err, "Unable to stringify JSON") catch {};
            return 2;
        };
    } else {
        std.json.Stringify.value(parsed.value, stringify_options, &output.writer) catch |err| {
            storeError(err, "Unable to stringify JSON") catch {};
            return 2;
        };
    }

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

const ObjectEntry = struct {
    key: []const u8,
    value: *const std.json.Value,
};

fn writeSortedValue(stringify: *std.json.Stringify, value: std.json.Value) !void {
    switch (value) {
        .array => |array| {
            try stringify.beginArray();
            for (array.items) |item| {
                try writeSortedValue(stringify, item);
            }
            try stringify.endArray();
        },
        .object => |object| {
            var entries = try std.array_list.Managed(ObjectEntry).initCapacity(allocator, object.count());
            defer entries.deinit();

            var it = object.iterator();
            while (it.next()) |entry| {
                entries.appendAssumeCapacity(.{
                    .key = entry.key_ptr.*,
                    .value = entry.value_ptr,
                });
            }

            sortObjectEntries(entries.items);

            try stringify.beginObject();
            for (entries.items) |entry| {
                try stringify.objectField(entry.key);
                try writeSortedValue(stringify, entry.value.*);
            }
            try stringify.endObject();
        },
        .number_string => |number| try stringify.print("{s}", .{number}),
        else => try stringify.write(value),
    }
}

fn sortObjectEntries(entries: []ObjectEntry) void {
    var index: usize = 1;
    while (index < entries.len) : (index += 1) {
        const current = entries[index];
        var insert_at = index;

        while (insert_at > 0 and keyLessThan(current.key, entries[insert_at - 1].key)) {
            entries[insert_at] = entries[insert_at - 1];
            insert_at -= 1;
        }

        entries[insert_at] = current;
    }
}

fn keyLessThan(left: []const u8, right: []const u8) bool {
    return std.mem.order(u8, left, right) == .lt;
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
