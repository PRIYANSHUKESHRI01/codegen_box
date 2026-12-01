<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(\App\Http\Middleware\SecurityHeaders::class);

        $middleware->alias([
            'role' => \App\Http\Middleware\EnsureUserHasRole::class,
            'permission' => \App\Http\Middleware\EnsureUserHasPermission::class,
            'staff.view' => \App\Http\Middleware\EnsureStaffViewPermission::class,
            'capability' => \App\Http\Middleware\EnsureStudentHasCapability::class,
            'account.active' => \App\Http\Middleware\EnsureAccountIsActive::class,
            'not.impersonating' => \App\Http\Middleware\RejectWritesWhileImpersonating::class,
            'not.readonly.staff' => \App\Http\Middleware\RejectWritesForReadOnlyStaff::class,
            'vault.integration' => \App\Http\Middleware\AuthenticateVaultIntegration::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
