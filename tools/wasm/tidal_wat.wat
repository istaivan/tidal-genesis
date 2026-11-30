;; tools/wasm/tidal_wat.wat — Hand-written WebAssembly Text kernel for Tidal Genesis v4.00
;; Real jobs: 30x30x30 spherical voxel grid flat indexing, E/W toroidal wrapping,
;; and deterministic achievement bitmask arbitration.

(module
  ;; Flat voxel index: gx + 30 * (gy + 30 * gz), returns -1 if out of bounds
  (func (export "wat_voxel_idx") (param $gx i32) (param $gy i32) (param $gz i32) (result i32)
    (if (i32.or
          (i32.or (i32.lt_s (local.get $gx) (i32.const 0)) (i32.ge_s (local.get $gx) (i32.const 30)))
          (i32.or
            (i32.or (i32.lt_s (local.get $gy) (i32.const 0)) (i32.ge_s (local.get $gy) (i32.const 30)))
            (i32.or (i32.lt_s (local.get $gz) (i32.const 0)) (i32.ge_s (local.get $gz) (i32.const 30)))))
      (then (return (i32.const -1))))
    (i32.add
      (local.get $gx)
      (i32.mul
        (i32.const 30)
        (i32.add (local.get $gy) (i32.mul (i32.const 30) (local.get $gz)))))
  )

  ;; Toroidal east/west grid wrap: ((gx + delta) % 30 + 30) % 30
  (func (export "wat_wrap_gx") (param $gx i32) (param $delta i32) (result i32)
    (i32.rem_s
      (i32.add
        (i32.rem_s (i32.add (local.get $gx) (local.get $delta)) (i32.const 30))
        (i32.const 30))
      (i32.const 30))
  )

  ;; Achievement bitmask evaluator (12-bit mask)
  (func (export "wat_popcount12") (param $mask i32) (result i32)
    (i32.popcnt (i32.and (local.get $mask) (i32.const 4095)))
  )

  ;; Overpopulation babies table for tool strength 0..4 => [0, 0, 1, 2, 4]
  (func (export "wat_overpop_babies") (param $strength i32) (result i32)
    (if (i32.le_s (local.get $strength) (i32.const 1)) (then (return (i32.const 0))))
    (if (i32.eq   (local.get $strength) (i32.const 2)) (then (return (i32.const 1))))
    (if (i32.eq   (local.get $strength) (i32.const 3)) (then (return (i32.const 2))))
    (i32.const 4)
  )

  ;; v4.50: Archipelago tidal flood/drain island radius scale x1000
  ;; High tide (>600) floods shelves (shrinks radius to 700), low tide (<400) exposes shoals (1080)
  (func (export "wat_archipelago_flood_x1000") (param $tide i32) (result i32)
    (local $t i32)
    (local.set $t (local.get $tide))
    (if (i32.lt_s (local.get $t) (i32.const 0))    (then (local.set $t (i32.const 0))))
    (if (i32.gt_s (local.get $t) (i32.const 1000)) (then (local.set $t (i32.const 1000))))
    (i32.sub (i32.const 1120) (i32.div_s (i32.mul (local.get $t) (i32.const 420)) (i32.const 1000)))
  )
)
