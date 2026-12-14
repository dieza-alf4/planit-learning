<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'course_id',
        'course_name',
        'title',
        'type',
        'deadline',
        'weight',
        'difficulty',
        'estimated_hours',
        'completed',
        'completed_week',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'deadline' => 'date:Y-m-d',
            'weight' => 'integer',
            'difficulty' => 'integer',
            'estimated_hours' => 'float',
            'completed' => 'boolean',
            'completed_week' => 'integer',
            'completed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }
}
