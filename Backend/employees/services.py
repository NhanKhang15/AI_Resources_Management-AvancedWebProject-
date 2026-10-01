def get_employee_from_request(request):
    """Danh tính nhân viên hiện tại, lấy từ request.user đã được xác thực qua JWT
    (xem employees.authentication.TrackingJWTAuthentication). Không còn đọc header
    tự chế — nếu request chưa xác thực hoặc user chưa gắn Employee, trả về None.
    """
    user = getattr(request, 'user', None)
    if user is None or not user.is_authenticated:
        return None
    return getattr(user, 'employee', None)


def employee_has_company_access(request, company_id):
    """True nếu user hiện tại được phép xem dữ liệu của company_id — dùng để
    chặn IDOR trên các API nhận company_id làm filter (xem audit bảo mật:
    nhiều endpoint từng tin company_id do client gửi lên mà không xác minh
    nhân viên có thực sự thuộc công ty đó không). superuser/staff luôn qua;
    nhân viên thường phải là thành viên đang hoạt động (left_at rỗng) của
    company_id đó HOẶC của một công ty tổ tiên (cha/ông...) — company_tree/
    project_options đã coi thành viên công ty mẹ có quyền xem toàn bộ công ty
    con đệ quy, nên quyền truy cập phải khớp đúng mô hình đó, không chỉ so
    khớp company_id chính xác (nếu không, quản lý công ty mẹ sẽ bị chặn nhầm
    khỏi dữ liệu công ty con mà họ vẫn thấy được trên cây Phân công/Dự án)."""
    if not company_id:
        return False
    user = getattr(request, 'user', None)
    if user is not None and (getattr(user, 'is_superuser', False) or getattr(user, 'is_staff', False)):
        return True
    employee = get_employee_from_request(request)
    if not employee:
        return False
    from .models import EmployeeCompany
    from companies.models import Company

    ids_to_check = [company_id]
    current_id = company_id
    for _ in range(50):  # giới hạn an toàn, tránh vòng lặp nếu dữ liệu parent bị hỏng
        parent_id = Company.objects.filter(id=current_id).values_list('parent_id', flat=True).first()
        if not parent_id:
            break
        ids_to_check.append(parent_id)
        current_id = parent_id

    return EmployeeCompany.objects.filter(
        employee=employee, company_id__in=ids_to_check, left_at__isnull=True
    ).exists()
