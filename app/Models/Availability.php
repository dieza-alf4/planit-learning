<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Availability extends Model
{
    use HasFactory;

    public const DEFAULT_SLOTS = [
        ['id' => '16-18', 'label' => '16-18', 'duration' => 2],
        ['id' => '19-21', 'label' => '19-21', 'duration' => 2],
        ['id' => '21-22', 'label' => '21-22', 'duration' => 1],
    ];

    public const DEFAULT_FREE_MAP = [
        'sen_16-18' => true,
        'sen_19-21' => true,
        'sel_16-18' => true,
        'sel_21-22' => true,
        'rab_19-21' => true,
        'kam_16-18' => true,
        'jum_21-22' => true,
        'sab_16-18' => true,
    ];

    protected $fillable = [
        'user_id',
        'max_hours_per_day',
        'weekly_goal_hours',
        'slots',
        'free_map',
    ];

    protected function casts(): array
    {
        return [
            'max_hours_per_day' => 'float',
            'weekly_goal_hours' => 'float',
            'slots' => 'array',
            'free_map' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
