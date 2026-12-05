# Sum a two-column daily CSV using signed-64-bit integer microdollars.
# Input is synthetic/exported rows, not a live API or proof of missing-day zeros.
def microdollars [value: string] {
    if $value !~ '^(0|[1-9][0-9]*)(\.[0-9]{1,6})?$' {
        error make {msg: 'cost_usd must be unsigned decimal text with at most six fractional digits'}
    }
    let parts = ($value | split row '.')
    let dollars = ($parts.0 | into int)
    let fraction = if ($parts | length) == 2 {
        $parts.1 | fill --alignment left --character '0' --width 6 | into int
    } else { 0 }
    if $dollars > 9223372036854 or ($dollars == 9223372036854 and $fraction > 775807) {
        error make {msg: 'cost_usd exceeds the supported integer range'}
    }
    ($dollars * 1000000) + $fraction
}

def main [csv_path: path] {
    let rows = (open --raw $csv_path | from csv --no-infer)
    if ($rows | is-empty) {
        error make {msg: 'expected at least one daily row'}
    }
    if ($rows | columns) != ['date_utc' 'cost_usd'] {
        error make {msg: 'expected date_utc,cost_usd columns in that order'}
    }
    let parsed = ($rows | each {|row|
        if $row.date_utc !~ '^\d{4}-\d{2}-\d{2}$' {
            error make {msg: 'date_utc must be a calendar date in YYYY-MM-DD format'}
        }
        $row.date_utc | into datetime --format '%Y-%m-%d' | ignore
        {date_utc: $row.date_utc, cost_microusd: (microdollars $row.cost_usd)}
    })
    if ($parsed.date_utc | uniq | length) != ($parsed | length) {
        error make {msg: 'duplicate daily dates are not supported'}
    }
    let total = ($parsed.cost_microusd | reduce --fold 0 {|amount, sum|
        if $amount > (9223372036854775807 - $sum) {
            error make {msg: 'total exceeds the supported integer range'}
        }
        $sum + $amount
    })
    let dollars = ($total // 1000000)
    let fraction = ($total mod 1000000 | into string | fill --alignment right --character '0' --width 6)
    {
        scope: 'input-rows-only'
        row_count: ($parsed | length)
        zero_rows: ($parsed | where cost_microusd == 0 | length)
        total_microusd: $total
        total_usd: $'($dollars).($fraction)'
    } | to json
}
