<?php

namespace App\Services\Sources;

use RuntimeException;

/** Raised when a source could not be read at all, so the run is recorded as failed, not empty. */
class SourceException extends RuntimeException {}
