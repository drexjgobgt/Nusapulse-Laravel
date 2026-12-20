<?php

namespace App\Http\Controllers;

use App\Services\Signals\SignalBuilder;
use Inertia\Inertia;
use Inertia\Response;

class SignalController extends Controller
{
    public function __invoke(SignalBuilder $builder): Response
    {
        return Inertia::render('signals', $builder->build());
    }
}
