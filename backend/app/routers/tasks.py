from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status

from app.repository import TaskRepository
from app.schemas import (
    ErrorResponse,
    HealthResponse,
    TaskInput,
    TaskResponse,
    TaskStatus,
    TaskStatusUpdate,
)

NOT_FOUND_DETAIL = "タスクが見つかりません"
NOT_FOUND_RESPONSE = {
    404: {"model": ErrorResponse, "description": NOT_FOUND_DETAIL},
}

router = APIRouter(prefix="/api")


def get_repository(request: Request) -> TaskRepository:
    return request.app.state.task_repository


@router.get(
    "/health",
    response_model=HealthResponse,
    tags=["health"],
    summary="ヘルスチェック",
)
def health_check() -> HealthResponse:
    return HealthResponse(status="ok")


@router.get(
    "/tasks",
    response_model=list[TaskResponse],
    tags=["tasks"],
    summary="タスク一覧取得",
)
def list_tasks(
    task_status: TaskStatus | None = Query(
        default=None,
        alias="status",
        description="ステータスで絞り込み（todo / in_progress / done）",
    ),
    q: str | None = Query(
        default=None,
        description="検索キーワード（title / description / assignee の部分一致）",
    ),
    repo: TaskRepository = Depends(get_repository),
) -> list[dict]:
    return repo.list_tasks(status=task_status, q=q)


@router.post(
    "/tasks",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["tasks"],
    summary="タスク新規登録",
)
def create_task(
    payload: TaskInput,
    repo: TaskRepository = Depends(get_repository),
) -> dict:
    return repo.create_task(payload)


@router.get(
    "/tasks/{id}",
    response_model=TaskResponse,
    responses=NOT_FOUND_RESPONSE,
    tags=["tasks"],
    summary="タスク詳細取得",
)
def get_task(
    id: int,
    repo: TaskRepository = Depends(get_repository),
) -> dict:
    task = repo.get_task(id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=NOT_FOUND_DETAIL,
        )
    return task


@router.put(
    "/tasks/{id}",
    response_model=TaskResponse,
    responses=NOT_FOUND_RESPONSE,
    tags=["tasks"],
    summary="タスク編集（全項目置換）",
)
def update_task(
    id: int,
    payload: TaskInput,
    repo: TaskRepository = Depends(get_repository),
) -> dict:
    task = repo.update_task(id, payload)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=NOT_FOUND_DETAIL,
        )
    return task


@router.patch(
    "/tasks/{id}/status",
    response_model=TaskResponse,
    responses=NOT_FOUND_RESPONSE,
    tags=["tasks"],
    summary="タスクステータス変更",
)
def update_task_status(
    id: int,
    payload: TaskStatusUpdate,
    repo: TaskRepository = Depends(get_repository),
) -> dict:
    task = repo.update_task_status(id, payload.status)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=NOT_FOUND_DETAIL,
        )
    return task


@router.delete(
    "/tasks/{id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=NOT_FOUND_RESPONSE,
    tags=["tasks"],
    summary="タスク削除",
)
def delete_task(
    id: int,
    repo: TaskRepository = Depends(get_repository),
) -> Response:
    deleted = repo.delete_task(id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=NOT_FOUND_DETAIL,
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
