<?php

namespace App\Http\Controllers;

use App\Services\Ai\GeminiClient;
use App\Services\AskData\QueryRunner;
use App\Services\AskData\QuestionParser;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AskController extends Controller
{
    public function __invoke(Request $request, QuestionParser $parser, QueryRunner $runner, GeminiClient $gemini): Response
    {
        $validated = $request->validate(['q' => ['nullable', 'string', 'min:3', 'max:500']]);
        $question = $validated['q'] ?? null;

        return Inertia::render('ask', [
            'question' => $question,
            'gemini' => $gemini->available(),
            'result' => $question ? $runner->run($parser->parse($question)) : null,
        ]);
    }
}
