<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\View\View;

class PlanItWebController extends Controller
{
    public function index(Request $request): View
    {
        $user = $request->user();

        return view('planit', [
            'user' => $user,
            'planitUser' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
        ]);
    }
}
