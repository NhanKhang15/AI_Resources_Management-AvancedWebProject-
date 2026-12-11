"""English display labels for task/project status values.

The stored values stay in Vietnamese (database data and comparisons depend on
them); anything shown to people (notifications, reports) goes through here.
"""

STATUS_LABELS_EN = {
    'Ý tưởng': 'Idea',
    'Cần làm': 'To do',
    'Đang làm': 'In progress',
    'Hoàn thành': 'Done',
    'Đề xuất & Chọn': 'Proposal',
    'Định nghĩa': 'Definition',
    'Triển khai': 'Delivery',
    'Tạm dừng': 'On hold',
    'Đang thực hiện': 'In progress',
    'Lên kế hoạch': 'Planning',
}


def status_label(value):
    if not value:
        return ''
    return STATUS_LABELS_EN.get(value, value)
