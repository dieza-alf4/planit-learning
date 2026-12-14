<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReminderSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'h3',
        'h1',
    ];

    protected function casts(): array
    {
        return [
            'h3' => 'boolean',
            'h1' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
