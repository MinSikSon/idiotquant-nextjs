(module
  (memory (export "memory") 1)
  (func $equals (param $term i32) (param $query i32) (param $length i32) (result i32)
    (local $end i32)
    (local.set $end (i32.add (local.get $query) (i32.shl (local.get $length) (i32.const 1))))
    (block $done
      (loop $characters
        (br_if $done (i32.eq (local.get $query) (local.get $end)))
        (if (i32.ne (i32.load16_u (local.get $term)) (i32.load16_u (local.get $query)))
          (then (return (i32.const 0))))
        (local.set $term (i32.add (local.get $term) (i32.const 2)))
        (local.set $query (i32.add (local.get $query) (i32.const 2)))
        (br $characters)))
    (i32.const 1))

  (func $contains (param $term i32) (param $length i32) (param $query i32) (param $size i32) (result i32)
    (local $end i32)
    (local $first i32)
    (local $needle v128)
    (local $hits i32)
    (local $candidate i32)
    (if (i32.or (i32.eqz (local.get $size)) (i32.lt_u (local.get $length) (local.get $size)))
      (then (return (i32.const 0))))
    (local.set $end
      (i32.add (local.get $term)
        (i32.shl (i32.add (i32.sub (local.get $length) (local.get $size)) (i32.const 1)) (i32.const 1))))
    (local.set $first (i32.load16_u (local.get $query)))
    (local.set $needle (i16x8.splat (local.get $first)))
    (block $tail
      (loop $vectors
        (br_if $tail (i32.lt_u (i32.sub (local.get $end) (local.get $term)) (i32.const 16)))
        (local.set $hits (i16x8.bitmask (i16x8.eq (v128.load align=2 (local.get $term)) (local.get $needle))))
        (block $next
          (loop $candidates
            (br_if $next (i32.eqz (local.get $hits)))
            (local.set $candidate
              (i32.add (local.get $term) (i32.shl (i32.ctz (local.get $hits)) (i32.const 1))))
            (if (call $equals (local.get $candidate) (local.get $query) (local.get $size))
              (then (return (i32.const 1))))
            (local.set $hits (i32.and (local.get $hits) (i32.sub (local.get $hits) (i32.const 1))))
            (br $candidates)))
        (local.set $term (i32.add (local.get $term) (i32.const 16)))
        (br $vectors)))
    (block $missing
      (loop $characters
        (br_if $missing (i32.eq (local.get $term) (local.get $end)))
        (if (i32.eq (i32.load16_u (local.get $term)) (local.get $first))
          (then
            (if (call $equals (local.get $term) (local.get $query) (local.get $size))
              (then (return (i32.const 1))))))
        (local.set $term (i32.add (local.get $term) (i32.const 2)))
        (br $characters)))
    (i32.const 0))

  (func $equalsAscii (param $term i32) (param $query i32) (param $length i32) (result i32)
    (local $end i32)
    (local.set $end (i32.add (local.get $query) (i32.shl (local.get $length) (i32.const 1))))
    (block $done
      (loop $characters
        (br_if $done (i32.eq (local.get $query) (local.get $end)))
        (if (i32.ne (i32.load8_u (local.get $term)) (i32.load16_u (local.get $query)))
          (then (return (i32.const 0))))
        (local.set $term (i32.add (local.get $term) (i32.const 1)))
        (local.set $query (i32.add (local.get $query) (i32.const 2)))
        (br $characters)))
    (i32.const 1))

  (func $containsAscii (param $term i32) (param $length i32) (param $query i32) (param $size i32) (result i32)
    (local $end i32)
    (local $first i32)
    (local $needle v128)
    (local $hits i32)
    (local $candidate i32)
    (if (i32.or (i32.eqz (local.get $size)) (i32.lt_u (local.get $length) (local.get $size)))
      (then (return (i32.const 0))))
    (local.set $end
      (i32.add (local.get $term)
        (i32.add (i32.sub (local.get $length) (local.get $size)) (i32.const 1))))
    (local.set $first (i32.load16_u (local.get $query)))
    (if (i32.gt_u (local.get $first) (i32.const 127))
      (then (return (i32.const 0))))
    (local.set $needle (i8x16.splat (local.get $first)))
    (block $tail
      (loop $vectors
        (br_if $tail (i32.lt_u (i32.sub (local.get $end) (local.get $term)) (i32.const 16)))
        (local.set $hits (i8x16.bitmask (i8x16.eq (v128.load align=1 (local.get $term)) (local.get $needle))))
        (block $next
          (loop $candidates
            (br_if $next (i32.eqz (local.get $hits)))
            (local.set $candidate
              (i32.add (local.get $term) (i32.ctz (local.get $hits))))
            (if (call $equalsAscii (local.get $candidate) (local.get $query) (local.get $size))
              (then (return (i32.const 1))))
            (local.set $hits (i32.and (local.get $hits) (i32.sub (local.get $hits) (i32.const 1))))
            (br $candidates)))
        (local.set $term (i32.add (local.get $term) (i32.const 16)))
        (br $vectors)))
    (block $missing
      (loop $characters
        (br_if $missing (i32.eq (local.get $term) (local.get $end)))
        (if (i32.eq (i32.load8_u (local.get $term)) (local.get $first))
          (then
            (if (call $equalsAscii (local.get $term) (local.get $query) (local.get $size))
              (then (return (i32.const 1))))))
        (local.set $term (i32.add (local.get $term) (i32.const 1)))
        (br $characters)))
    (i32.const 0))

  (func $rankTerm
    (param $record i32) (param $lower i32) (param $lowerLength i32)
    (param $disassembled i32) (param $disassembledLength i32)
    (param $initialsOnly i32) (param $output i32)
    (local $term i32)
    (local $length i32)
    (local $out i32)
    (local $code i32)
    (local $variant i32)
    (local $descriptor i32)
    (local $ascii i32)
    (local $best i32)
    (local $exactAlias i32)
    (local $rank i32)
    (local $query i32)
    (local $size i32)
    (block $next
      (local.set $descriptor (i32.load offset=4 (local.get $record)))
      (local.set $out
        (i32.add (local.get $output)
          (i32.and (i32.shr_u (local.get $descriptor) (i32.const 12)) (i32.const 65535))))
      (local.set $best (i32.load8_u (local.get $out)))
      (local.set $exactAlias (i32.and (local.get $best) (i32.const 128)))
      (local.set $best (i32.and (local.get $best) (i32.const 127)))
      (local.set $code (i32.and (i32.shr_u (local.get $descriptor) (i32.const 28)) (i32.const 7)))
      (local.set $ascii (i32.shr_u (local.get $descriptor) (i32.const 31)))
      (local.set $variant (i32.and (local.get $code) (i32.const 3)))
      (local.set $term (i32.load (local.get $record)))
      (local.set $length (i32.and (local.get $descriptor) (i32.const 4095)))
      (local.set $query (local.get $lower))
      (local.set $size (local.get $lowerLength))
      (if (i32.and (i32.eq (local.get $variant) (i32.const 1))
            (i32.eq (local.get $length) (local.get $size)))
        (then
          (if (if (result i32) (local.get $ascii)
                  (then (call $equalsAscii (local.get $term) (local.get $query) (local.get $size)))
                  (else (call $equals (local.get $term) (local.get $query) (local.get $size))))
            (then
              (i32.store8 (local.get $out)
                (i32.or (i32.const 128)
                  (i32.ne (local.get $best) (i32.const 0))))
              (br $next)))))
      (br_if $next (i32.eqz (local.get $best)))
      (if (i32.lt_u (local.get $variant) (i32.const 2))
        (then
          (if (i32.ge_u (local.get $length) (local.get $size))
            (then
              (local.set $rank
                (i32.add (local.get $variant)
                  (select (i32.const 0) (i32.const 2)
                    (i32.eq (local.get $length) (local.get $size)))))
              (if (i32.lt_u (local.get $rank) (local.get $best))
                (then
                  (if (if (result i32) (local.get $ascii)
                          (then (call $equalsAscii (local.get $term) (local.get $query) (local.get $size)))
                          (else (call $equals (local.get $term) (local.get $query) (local.get $size))))
                    (then
                      (i32.store8 (local.get $out) (i32.or (local.get $exactAlias) (local.get $rank)))
                      (br $next))))))))
        (else
          (if (i32.eq (local.get $variant) (i32.const 2))
            (then
              (local.set $query (local.get $disassembled))
              (local.set $size (local.get $disassembledLength)))
            (else (br_if $next (i32.eqz (local.get $initialsOnly)))))))
      (br_if $next (i32.le_u (local.get $best) (i32.const 4)))
      (if (if (result i32) (local.get $ascii)
            (then (call $containsAscii (local.get $term) (local.get $length) (local.get $query) (local.get $size)))
            (else (call $contains (local.get $term) (local.get $length) (local.get $query) (local.get $size))))
        (then
          (i32.store8 (local.get $out) (i32.or (local.get $exactAlias) (i32.const 4)))
          (br $next)))
      (if (i32.and (i32.ne (i32.and (local.get $code) (i32.const 4)) (i32.const 0))
            (i32.ne (local.get $lower) (local.get $disassembled)))
        (then
          (if (if (result i32) (local.get $ascii)
                (then (call $containsAscii (local.get $term) (local.get $length)
                  (local.get $disassembled) (local.get $disassembledLength)))
                (else (call $contains (local.get $term) (local.get $length)
                  (local.get $disassembled) (local.get $disassembledLength))))
            (then (i32.store8 (local.get $out) (i32.or (local.get $exactAlias) (i32.const 4))))))))
  )

  (func (export "scanMasked")
    (param $records i32) (param $count i32)
    (param $lower i32) (param $lowerLength i32)
    (param $disassembled i32) (param $disassembledLength i32)
    (param $initialsOnly i32) (param $output i32)
    (param $signatures i32) (param $mask i32) (param $disassembledMask i32)
    (local $end i32)
    (local $bits i32)
    (local $record i32)
    (local $needle v128)
    (local $disassembledNeedle v128)
    (local $lanes v128)
    (local $signature i32)
    (local.set $end (i32.add (local.get $signatures) (i32.shl (local.get $count) (i32.const 2))))
    (local.set $needle (i32x4.splat (local.get $mask)))
    (local.set $disassembledNeedle (i32x4.splat (local.get $disassembledMask)))
    (block $tail
      (loop $vectors
        (br_if $tail (i32.lt_u (i32.sub (local.get $end) (local.get $signatures)) (i32.const 16)))
        (local.set $lanes (v128.load align=4 (local.get $signatures)))
        (local.set $bits
          (i32x4.bitmask
            (v128.or
              (i32x4.eq (v128.and (local.get $lanes) (local.get $needle)) (local.get $needle))
              (i32x4.eq (v128.and (local.get $lanes) (local.get $disassembledNeedle))
                (local.get $disassembledNeedle)))))
        (block $next
          (loop $matches
            (br_if $next (i32.eqz (local.get $bits)))
            (local.set $record
              (i32.add (local.get $records) (i32.shl (i32.ctz (local.get $bits)) (i32.const 3))))
            (call $rankTerm (local.get $record) (local.get $lower) (local.get $lowerLength)
              (local.get $disassembled) (local.get $disassembledLength) (local.get $initialsOnly) (local.get $output))
            (local.set $bits (i32.and (local.get $bits) (i32.sub (local.get $bits) (i32.const 1))))
            (br $matches)))
        (local.set $records (i32.add (local.get $records) (i32.const 32)))
        (local.set $signatures (i32.add (local.get $signatures) (i32.const 16)))
        (br $vectors)))
    (block $done
      (loop $scalar
        (br_if $done (i32.eq (local.get $signatures) (local.get $end)))
        (local.set $signature (i32.load (local.get $signatures)))
        (if (i32.or
              (i32.eq (i32.and (local.get $signature) (local.get $mask)) (local.get $mask))
              (i32.eq (i32.and (local.get $signature) (local.get $disassembledMask))
                (local.get $disassembledMask)))
          (then
            (call $rankTerm (local.get $records) (local.get $lower) (local.get $lowerLength)
              (local.get $disassembled) (local.get $disassembledLength) (local.get $initialsOnly) (local.get $output))))
        (local.set $records (i32.add (local.get $records) (i32.const 8)))
        (local.set $signatures (i32.add (local.get $signatures) (i32.const 4)))
        (br $scalar))))
  (func (export "collect") (param $from i32) (param $size i32) (param $result i32)
    (local $i i32) (local $bits i32) (local $id i32) (local $rank i32)
    (local $bucket i32) (local $count i32) (local $tail i32)
    (memory.fill (local.get $result) (i32.const 0) (i32.const 228))
    (block $done
      (loop $blocks
        (br_if $done (i32.ge_u (local.get $i) (local.get $size)))
        (local.set $bits
          (i8x16.bitmask (i8x16.ne
            (v128.load (i32.add (local.get $from) (local.get $i)))
            (i8x16.splat (i32.const 127)))))
        (local.set $tail (i32.sub (local.get $size) (local.get $i)))
        (if (i32.lt_u (local.get $tail) (i32.const 16))
          (then (local.set $bits (i32.and (local.get $bits) (i32.sub (i32.shl (i32.const 1) (local.get $tail)) (i32.const 1))))))
        (block $advance
          (loop $matches
            (br_if $advance (i32.eqz (local.get $bits)))
            (local.set $id (i32.add (local.get $i) (i32.ctz (local.get $bits))))
            (local.set $rank (i32.load8_u (i32.add (local.get $from) (local.get $id))))
            (if (i32.and (local.get $rank) (i32.const 128))
              (then
                (i32.store offset=224 (local.get $result) (local.get $id))
                (i32.store offset=220 (local.get $result)
                  (i32.add (i32.load offset=220 (local.get $result)) (i32.const 1)))))
            (local.set $bucket (i32.add (local.get $result)
              (i32.mul (i32.and (local.get $rank) (i32.const 127)) (i32.const 44))))
            (local.set $count (i32.load (local.get $bucket)))
            (if (i32.lt_u (local.get $count) (i32.const 10))
              (then
                (i32.store offset=4 (i32.add (local.get $bucket) (i32.shl (local.get $count) (i32.const 2))) (local.get $id))
                (i32.store (local.get $bucket) (i32.add (local.get $count) (i32.const 1)))))
            (local.set $bits (i32.and (local.get $bits) (i32.sub (local.get $bits) (i32.const 1))))
            (br $matches)))
        (local.set $i (i32.add (local.get $i) (i32.const 16)))
        (br $blocks))))
)
